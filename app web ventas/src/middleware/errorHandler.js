const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  // Logging del error
  logger.error(`${err.status.toUpperCase()}: ${err.message}`, {
    stack: err.stack,
    path: req.path,
    method: req.method,
    ip: req.ip,
  });

  // Errores operacionales (conocidos)
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      status: err.status,
      message: err.message,
    });
  }

  // Errores de programación o desconocidos
  let message = 'Error interno del servidor';
  
  // Error de PostgreSQL
  if (err.code) {
    if (err.code === '23505') { // Unique violation
      message = 'El recurso ya existe';
      err.statusCode = 409;
    } else if (err.code === '23503') { // Foreign key violation
      message = 'Referencia inválida';
      err.statusCode = 400;
    } else if (err.code === '23502') { // Not null violation
      message = 'Falta un campo requerido';
      err.statusCode = 400;
    }
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    message = 'Token inválido';
    err.statusCode = 401;
  }
  if (err.name === 'TokenExpiredError') {
    message = 'Token expirado';
    err.statusCode = 401;
  }

  res.status(err.statusCode).json({
    status: err.status,
    message: process.env.NODE_ENV === 'production' ? message : err.message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
