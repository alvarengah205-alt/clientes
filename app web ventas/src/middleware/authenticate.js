const jwt = require('jsonwebtoken');
const AppError = require('../utils/AppError');
const { query } = require('../config/database');

const authenticate = async (req, res, next) => {
  try {
    // Obtener token del header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('No se proporcionó token de autenticación', 401);
    }

    const token = authHeader.split(' ')[1];

    // Verificar token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Verificar que el usuario existe y está activo
    const result = await query(
      'SELECT id, email, role, is_active FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (!result.rows[0]) {
      throw new AppError('El usuario no existe', 401);
    }

    if (!result.rows[0].is_active) {
      throw new AppError('El usuario está inactivo', 401);
    }

    // Adjuntar información del usuario al request
    req.user = {
      userId: result.rows[0].id,
      email: result.rows[0].email,
      role: result.rows[0].role,
    };

    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError') {
      return next(new AppError('Token inválido', 401));
    }
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Token expirado', 401));
    }
    next(err);
  }
};

module.exports = authenticate;
