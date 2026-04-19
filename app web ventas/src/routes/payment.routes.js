const express = require('express');
const router = express.Router();
const PaymentService = require('../services/payment.service');
const authenticate = require('../middleware/authenticate');
const stripe = require('../services/stripe');
const AppError = require('../utils/AppError');

/**
 * POST /api/payments/intent
 * Crear un PaymentIntent para cobro único
 */
router.post('/intent', authenticate, async (req, res, next) => {
  try {
    const { amount, currency = 'usd' } = req.body;

    const result = await PaymentService.createPaymentIntent({
      amount,
      currency,
      userId: req.user.userId
    });
    
    res.json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/payments/subscriptions
 * Crear suscripción
 */
router.post('/subscriptions', authenticate, async (req, res, next) => {
  try {
    const { priceId, paymentMethodId, trialDays = 0 } = req.body;

    const result = await PaymentService.createSubscription({
      userId: req.user.userId,
      priceId,
      paymentMethodId,
      trialDays
    });
    
    res.status(201).json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/payments/subscriptions/me
 * Obtener suscripción activa del usuario
 */
router.get('/subscriptions/me', authenticate, async (req, res, next) => {
  try {
    const subscription = await PaymentService.getActiveSubscription(req.user.userId);
    
    res.json({
      success: true,
      data: subscription
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/payments/subscriptions/me
 * Cancelar suscripción al final del período
 */
router.delete('/subscriptions/me', authenticate, async (req, res, next) => {
  try {
    const result = await PaymentService.cancelSubscription(req.user.userId);
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/payments/subscriptions/me/plan
 * Cambiar plan de suscripción
 */
router.put('/subscriptions/me/plan', authenticate, async (req, res, next) => {
  try {
    const { newPriceId } = req.body;

    const result = await PaymentService.changePlan(req.user.userId, newPriceId);
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/payments/portal
 * Crear sesión de portal de facturación
 */
router.get('/portal', authenticate, async (req, res, next) => {
  try {
    const result = await PaymentService.createBillingPortalSession(req.user.userId);
    
    res.json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/payments/methods
 * Listar métodos de pago guardados
 */
router.get('/methods', authenticate, async (req, res, next) => {
  try {
    const methods = await PaymentService.listPaymentMethods(req.user.userId);
    
    res.json({
      success: true,
      data: methods
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/payments/webhook
 * Webhook de Stripe - NO requiere autenticación JWT
 */
router.post('/webhook', async (req, res, next) => {
  try {
    const signature = req.headers['stripe-signature'];
    
    if (!signature) {
      throw new AppError('Firma de Stripe no proporcionada', 400);
    }

    // Construir evento con rawBody
    let event;
    try {
      event = stripe.constructWebhookEvent(req.rawBody, signature);
    } catch (err) {
      throw new AppError(`Webhook inválido: ${err.message}`, 400);
    }

    // Procesar evento
    await PaymentService.processWebhookEvent(event);
    
    res.json({ received: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
