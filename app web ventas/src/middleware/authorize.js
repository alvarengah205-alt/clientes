const AppError = require('../utils/AppError');

// Middleware para autorizar roles específicos
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('No autenticado', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('No tienes permisos para realizar esta acción', 403)
      );
    }

    next();
  };
};

module.exports = authorize;
