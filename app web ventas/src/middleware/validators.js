const { body, param, query: queryValidator, validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

// Middleware para manejar errores de validación
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return next(new AppError(errors.array()[0].msg, 400));
  }
  next();
};

// Validadores comunes
const validators = {
  // Registro de usuario
  register: [
    body('name').trim().notEmpty().withMessage('El nombre es requerido'),
    body('email').isEmail().normalizeEmail().withMessage('Email inválido'),
    body('password').isLength({ min: 6 }).withMessage('La contraseña debe tener al menos 6 caracteres'),
    validate,
  ],

  // Login
  login: [
    body('email').isEmail().normalizeEmail().withMessage('Email inválido'),
    body('password').notEmpty().withMessage('La contraseña es requerida'),
    validate,
  ],

  // ID de usuario (UUID)
  userId: [
    param('id').isUUID().withMessage('ID de usuario inválido'),
    validate,
  ],

  // Pago único
  createPayment: [
    body('amount').isInt({ min: 100 }).withMessage('El monto mínimo es $1.00'),
    body('currency').optional().isIn(['usd', 'eur', 'mxn']).withMessage('Moneda no soportada'),
    validate,
  ],

  // Suscripción
  createSubscription: [
    body('priceId').notEmpty().withMessage('El priceId es requerido'),
    body('paymentMethodId').notEmpty().withMessage('El paymentMethodId es requerido'),
    validate,
  ],

  // Cambio de plan
  changePlan: [
    body('newPriceId').notEmpty().withMessage('El newPriceId es requerido'),
    validate,
  ],
};

module.exports = { validate, validators };
