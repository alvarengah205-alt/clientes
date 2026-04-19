const express = require('express');
const router = express.Router();

// Importar rutas
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const paymentRoutes = require('./payment.routes');

// Rutas de autenticación
router.use('/auth', authRoutes);

// Rutas de usuarios (requieren autenticación)
router.use('/users', userRoutes);

// Rutas de pagos
router.use('/payments', paymentRoutes);

// Ruta raíz de API
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'API de Ventas SaaS',
    version: '1.0.0',
    endpoints: {
      auth: {
        register: 'POST /api/auth/register',
        login: 'POST /api/auth/login',
        refresh: 'POST /api/auth/refresh',
        logout: 'POST /api/auth/logout',
        changePassword: 'POST /api/auth/change-password'
      },
      users: {
        getProfile: 'GET /api/users/me',
        updateProfile: 'PUT /api/users/me',
        deleteAccount: 'DELETE /api/users/me'
      },
      payments: {
        createPaymentIntent: 'POST /api/payments/intent',
        createSubscription: 'POST /api/payments/subscriptions',
        getSubscription: 'GET /api/payments/subscriptions/me',
        cancelSubscription: 'DELETE /api/payments/subscriptions/me',
        changePlan: 'PUT /api/payments/subscriptions/me/plan',
        billingPortal: 'GET /api/payments/portal',
        paymentMethods: 'GET /api/payments/methods',
        webhook: 'POST /api/payments/webhook'
      }
    }
  });
});

module.exports = router;
