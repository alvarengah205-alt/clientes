const stripe = require('./stripe');
const { query } = require('../config/database');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const Payment = require('../models/Payment');
const AppError = require('../utils/AppError');

class PaymentService {
  /**
   * Crear un PaymentIntent para cobro único
   */
  static async createPaymentIntent({ amount, currency = 'usd', userId }) {
    if (!amount || amount <= 0) {
      throw new AppError('Monto inválido', 400);
    }

    const result = await stripe.createPaymentIntent({
      amount,
      currency,
      userId
    });

    // Registrar el pago en la DB
    await Payment.create({
      userId,
      amount,
      currency,
      stripePaymentIntentId: result.paymentIntentId,
      status: 'pending',
      type: 'one_time'
    });

    return result;
  }

  /**
   * Crear suscripción
   */
  static async createSubscription({ userId, priceId, paymentMethodId, trialDays = 0 }) {
    if (!priceId || !paymentMethodId) {
      throw new AppError('priceId y paymentMethodId son requeridos', 400);
    }

    // Obtener datos del usuario
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('Usuario no encontrado', 404);
    }

    // Crear o recuperar customer en Stripe
    const customerId = await stripe.getOrCreateCustomer({
      userId,
      email: user.email,
      name: user.name,
      db: { query }
    });

    // Adjuntar método de pago
    await stripe.attachPaymentMethod(customerId, paymentMethodId);

    // Crear suscripción
    const subscriptionData = await stripe.createSubscription({
      customerId,
      priceId,
      trialDays
    });

    // Guardar en DB
    const subscription = await Subscription.upsert({
      userId,
      stripeSubscriptionId: subscriptionData.subscriptionId,
      priceId,
      status: subscriptionData.status,
      currentPeriodEnd: subscriptionData.currentPeriodEnd
    });

    return {
      ...subscriptionData,
      subscription
    };
  }

  /**
   * Obtener suscripción activa del usuario
   */
  static async getActiveSubscription(userId) {
    const subscription = await Subscription.findActiveByUserId(userId);
    
    if (!subscription) {
      throw new AppError('No tienes una suscripción activa', 404);
    }

    return subscription;
  }

  /**
   * Cancelar suscripción al final del período
   */
  static async cancelSubscription(userId) {
    const subscription = await Subscription.findActiveByUserId(userId);
    
    if (!subscription) {
      throw new AppError('No tienes una suscripción activa', 404);
    }

    await stripe.cancelSubscription(subscription.stripe_subscription_id);
    await Subscription.cancel(subscription.stripe_subscription_id);

    return { message: 'Suscripción cancelada al final del período' };
  }

  /**
   * Cambiar plan de suscripción
   */
  static async changePlan(userId, newPriceId) {
    if (!newPriceId) {
      throw new AppError('newPriceId es requerido', 400);
    }

    const subscription = await Subscription.findActiveByUserId(userId);
    
    if (!subscription) {
      throw new AppError('No tienes una suscripción activa', 404);
    }

    await stripe.changeSubscriptionPlan(subscription.stripe_subscription_id, newPriceId);
    
    const updated = await Subscription.updateStatus(
      subscription.stripe_subscription_id,
      subscription.status,
      null
    );

    // Actualizar price_id
    await query(
      'UPDATE subscriptions SET price_id = $1 WHERE user_id = $2',
      [newPriceId, userId]
    );

    return { message: 'Plan actualizado correctamente' };
  }

  /**
   * Crear sesión de portal de facturación
   */
  static async createBillingPortalSession(userId) {
    const user = await User.findById(userId);
    
    if (!user || !user.stripe_customer_id) {
      throw new AppError('No tienes un perfil de pago aún', 404);
    }

    const returnUrl = process.env.FRONTEND_URL || 'https://midominio.com/dashboard';
    const url = await stripe.createBillingPortalSession(user.stripe_customer_id, returnUrl);

    return { url };
  }

  /**
   * Listar métodos de pago guardados
   */
  static async listPaymentMethods(userId) {
    const user = await User.findById(userId);
    
    if (!user || !user.stripe_customer_id) {
      return [];
    }

    const methods = await stripe.listPaymentMethods(user.stripe_customer_id);
    
    return methods.map(m => ({
      id: m.id,
      brand: m.card?.brand,
      last4: m.card?.last4,
      expMonth: m.card?.exp_month,
      expYear: m.card?.exp_year,
    }));
  }

  /**
   * Procesar evento de webhook
   */
  static async processWebhookEvent(event) {
    switch (event.type) {
      case 'payment_intent.succeeded': {
        const pi = event.data.object;
        const payment = await Payment.findByStripeId(pi.id);
        
        if (payment) {
          await Payment.updateStatus(pi.id, 'succeeded');
        }
        
        console.log(`✅ Pago exitoso: ${pi.id} — $${pi.amount / 100}`);
        break;
      }

      case 'payment_intent.payment_failed': {
        const pi = event.data.object;
        const payment = await Payment.findByStripeId(pi.id);
        
        if (payment) {
          await Payment.updateStatus(pi.id, 'failed');
        }
        
        console.warn(`❌ Pago fallido: ${pi.id} — ${pi.last_payment_error?.message}`);
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object;
        if (invoice.subscription) {
          const periodEnd = invoice.lines?.data[0]?.period?.end 
            ? new Date(invoice.lines.data[0].period.end * 1000) 
            : null;
          
          await Subscription.updateStatus(
            invoice.subscription,
            'active',
            periodEnd
          );
          
          console.log(`✅ Suscripción renovada: ${invoice.subscription}`);
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        if (invoice.subscription) {
          await Subscription.updateStatus(invoice.subscription, 'past_due');
          console.warn(`⚠️ Pago de suscripción fallido: ${invoice.subscription}`);
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object;
        await query(
          "UPDATE subscriptions SET status = 'canceled' WHERE stripe_subscription_id = $1",
          [sub.id]
        );
        console.log(`🚫 Suscripción cancelada: ${sub.id}`);
        break;
      }

      case 'customer.subscription.updated': {
        const sub = event.data.object;
        const periodEnd = sub.current_period_end 
          ? new Date(sub.current_period_end * 1000) 
          : null;
        
        await Subscription.updateStatus(sub.id, sub.status, periodEnd);
        console.log(`🔄 Suscripción actualizada: ${sub.id} → ${sub.status}`);
        break;
      }

      default:
        console.log(`Evento no manejado: ${event.type}`);
    }
  }
}

module.exports = PaymentService;
