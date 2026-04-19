const Stripe = require("stripe");

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

// ─────────────────────────────────────────────────────
// COBROS ÚNICOS
// ─────────────────────────────────────────────────────

/**
 * Crea un PaymentIntent para un cobro único.
 * El frontend usa el clientSecret para confirmar el pago con Stripe.js
 */
async function createPaymentIntent({ amount, currency = "usd", userId, metadata = {} }) {
  const paymentIntent = await stripe.paymentIntents.create({
    amount,          // en centavos: $10.00 = 1000
    currency,
    metadata: { userId, ...metadata },
    automatic_payment_methods: { enabled: true },
  });

  return {
    clientSecret: paymentIntent.client_secret,
    paymentIntentId: paymentIntent.id,
  };
}

/**
 * Confirma manualmente un PaymentIntent (usado en pagos server-side).
 */
async function confirmPaymentIntent(paymentIntentId, paymentMethodId) {
  return stripe.paymentIntents.confirm(paymentIntentId, {
    payment_method: paymentMethodId,
  });
}

// ─────────────────────────────────────────────────────
// CLIENTES STRIPE
// ─────────────────────────────────────────────────────

/**
 * Crea o recupera un Customer de Stripe vinculado al usuario.
 */
async function getOrCreateCustomer({ userId, email, name, db }) {
  // Busca si ya existe en tu DB
  const result = await db.query(
    "SELECT stripe_customer_id FROM users WHERE id = $1",
    [userId]
  );
  const existing = result.rows[0]?.stripe_customer_id;
  if (existing) return existing;

  // Crea el customer en Stripe
  const customer = await stripe.customers.create({
    email,
    name,
    metadata: { userId },
  });

  // Guarda el ID en tu DB
  await db.query(
    "UPDATE users SET stripe_customer_id = $1 WHERE id = $2",
    [customer.id, userId]
  );

  return customer.id;
}

// ─────────────────────────────────────────────────────
// SUSCRIPCIONES
// ─────────────────────────────────────────────────────

/**
 * Crea una suscripción para un customer.
 * Requiere que el customer ya tenga un payment method guardado.
 */
async function createSubscription({ customerId, priceId, trialDays = 0 }) {
  const params = {
    customer: customerId,
    items: [{ price: priceId }],
    payment_behavior: "default_incomplete",
    expand: ["latest_invoice.payment_intent"],
  };

  if (trialDays > 0) {
    params.trial_period_days = trialDays;
  }

  const subscription = await stripe.subscriptions.create(params);

  return {
    subscriptionId: subscription.id,
    status: subscription.status,
    clientSecret: subscription.latest_invoice?.payment_intent?.client_secret,
    currentPeriodEnd: new Date(subscription.current_period_end * 1000),
  };
}

/**
 * Cancela una suscripción al final del período actual.
 */
async function cancelSubscription(subscriptionId) {
  return stripe.subscriptions.update(subscriptionId, {
    cancel_at_period_end: true,
  });
}

/**
 * Cancela una suscripción de inmediato.
 */
async function cancelSubscriptionNow(subscriptionId) {
  return stripe.subscriptions.cancel(subscriptionId);
}

/**
 * Cambia el plan de una suscripción (upgrade / downgrade).
 */
async function changeSubscriptionPlan(subscriptionId, newPriceId) {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);

  return stripe.subscriptions.update(subscriptionId, {
    items: [
      {
        id: subscription.items.data[0].id,
        price: newPriceId,
      },
    ],
    proration_behavior: "always_invoice",
  });
}

/**
 * Genera un portal de facturación para que el usuario gestione su suscripción.
 */
async function createBillingPortalSession(customerId, returnUrl) {
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  });
  return session.url;
}

// ─────────────────────────────────────────────────────
// MÉTODOS DE PAGO
// ─────────────────────────────────────────────────────

/**
 * Adjunta un método de pago a un customer y lo define como predeterminado.
 */
async function attachPaymentMethod(customerId, paymentMethodId) {
  await stripe.paymentMethods.attach(paymentMethodId, { customer: customerId });

  await stripe.customers.update(customerId, {
    invoice_settings: { default_payment_method: paymentMethodId },
  });
}

/**
 * Lista los métodos de pago guardados de un customer.
 */
async function listPaymentMethods(customerId) {
  const methods = await stripe.paymentMethods.list({
    customer: customerId,
    type: "card",
  });
  return methods.data;
}

// ─────────────────────────────────────────────────────
// WEBHOOKS
// ─────────────────────────────────────────────────────

/**
 * Valida y parsea un evento de webhook de Stripe.
 * Lanza error si la firma es inválida.
 */
function constructWebhookEvent(rawBody, signature) {
  return stripe.webhooks.constructEvent(
    rawBody,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET
  );
}

module.exports = {
  createPaymentIntent,
  confirmPaymentIntent,
  getOrCreateCustomer,
  createSubscription,
  cancelSubscription,
  cancelSubscriptionNow,
  changeSubscriptionPlan,
  createBillingPortalSession,
  attachPaymentMethod,
  listPaymentMethods,
  constructWebhookEvent,
};
