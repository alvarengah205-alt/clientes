const router = require("express").Router();
const { authMiddleware } = require("../middleware/auth");
const { getDB } = require("../db");
const stripe = require("../services/stripe");

// Todas las rutas (excepto webhook) requieren JWT
router.use("/webhook", (req, res, next) => next()); // excluye webhook del auth
router.use((req, res, next) => {
  if (req.path === "/webhook") return next();
  return authMiddleware(req, res, next);
});

// ─────────────────────────────────────────────────────
// COBROS ÚNICOS
// ─────────────────────────────────────────────────────

// POST /payments/intent — crea un PaymentIntent
router.post("/intent", async (req, res) => {
  try {
    const { amount, currency = "usd" } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: "Monto inválido" });
    }

    const result = await stripe.createPaymentIntent({
      amount,
      currency,
      userId: req.user.userId,
    });

    res.json(result);
  } catch (err) {
    console.error("Error creando PaymentIntent:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────
// SUSCRIPCIONES
// ─────────────────────────────────────────────────────

// POST /payments/subscriptions — crear suscripción
router.post("/subscriptions", async (req, res) => {
  try {
    const { priceId, paymentMethodId, trialDays = 0 } = req.body;

    if (!priceId || !paymentMethodId) {
      return res.status(400).json({ error: "priceId y paymentMethodId son requeridos" });
    }

    const db = getDB();

    // Obtener datos del usuario
    const userResult = await db.query(
      "SELECT email, name FROM users WHERE id = $1",
      [req.user.userId]
    );
    const user = userResult.rows[0];

    // Crear o recuperar customer en Stripe
    const customerId = await stripe.getOrCreateCustomer({
      userId: req.user.userId,
      email: user.email,
      name: user.name,
      db,
    });

    // Adjuntar método de pago
    await stripe.attachPaymentMethod(customerId, paymentMethodId);

    // Crear suscripción
    const subscription = await stripe.createSubscription({
      customerId,
      priceId,
      trialDays,
    });

    // Guardar en DB
    await db.query(
      `INSERT INTO subscriptions (user_id, stripe_subscription_id, price_id, status, current_period_end)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id) DO UPDATE
       SET stripe_subscription_id = $2, price_id = $3, status = $4, current_period_end = $5`,
      [req.user.userId, subscription.subscriptionId, priceId, subscription.status, subscription.currentPeriodEnd]
    );

    res.status(201).json(subscription);
  } catch (err) {
    console.error("Error creando suscripción:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET /payments/subscriptions/me — estado de mi suscripción
router.get("/subscriptions/me", async (req, res) => {
  try {
    const db = getDB();
    const result = await db.query(
      "SELECT * FROM subscriptions WHERE user_id = $1",
      [req.user.userId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "No tienes una suscripción activa" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /payments/subscriptions/me — cancelar al final del período
router.delete("/subscriptions/me", async (req, res) => {
  try {
    const db = getDB();
    const result = await db.query(
      "SELECT stripe_subscription_id FROM subscriptions WHERE user_id = $1",
      [req.user.userId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "No tienes una suscripción activa" });
    }

    await stripe.cancelSubscription(result.rows[0].stripe_subscription_id);

    await db.query(
      "UPDATE subscriptions SET status = 'canceling' WHERE user_id = $1",
      [req.user.userId]
    );

    res.json({ message: "Suscripción cancelada al final del período" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /payments/subscriptions/me/plan — cambiar de plan
router.put("/subscriptions/me/plan", async (req, res) => {
  try {
    const { newPriceId } = req.body;
    if (!newPriceId) return res.status(400).json({ error: "newPriceId es requerido" });

    const db = getDB();
    const result = await db.query(
      "SELECT stripe_subscription_id FROM subscriptions WHERE user_id = $1",
      [req.user.userId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "No tienes una suscripción activa" });
    }

    await stripe.changeSubscriptionPlan(result.rows[0].stripe_subscription_id, newPriceId);

    await db.query(
      "UPDATE subscriptions SET price_id = $1 WHERE user_id = $2",
      [newPriceId, req.user.userId]
    );

    res.json({ message: "Plan actualizado correctamente" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET /payments/portal — portal de facturación de Stripe
router.get("/portal", async (req, res) => {
  try {
    const db = getDB();
    const result = await db.query(
      "SELECT stripe_customer_id FROM users WHERE id = $1",
      [req.user.userId]
    );

    const customerId = result.rows[0]?.stripe_customer_id;
    if (!customerId) {
      return res.status(404).json({ error: "No tienes un perfil de pago aún" });
    }

    const returnUrl = process.env.FRONTEND_URL || "https://midominio.com/dashboard";
    const url = await stripe.createBillingPortalSession(customerId, returnUrl);

    res.json({ url });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// GET /payments/methods — listar tarjetas guardadas
router.get("/methods", async (req, res) => {
  try {
    const db = getDB();
    const result = await db.query(
      "SELECT stripe_customer_id FROM users WHERE id = $1",
      [req.user.userId]
    );

    const customerId = result.rows[0]?.stripe_customer_id;
    if (!customerId) return res.json([]);

    const methods = await stripe.listPaymentMethods(customerId);
    res.json(methods.map(m => ({
      id: m.id,
      brand: m.card.brand,
      last4: m.card.last4,
      expMonth: m.card.exp_month,
      expYear: m.card.exp_year,
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────
// WEBHOOK DE STRIPE
// ─────────────────────────────────────────────────────

// POST /payments/webhook — recibe eventos de Stripe
// IMPORTANTE: esta ruta necesita el body RAW (sin parsear)
router.post("/webhook", async (req, res) => {
  const signature = req.headers["stripe-signature"];

  let event;
  try {
    event = stripe.constructWebhookEvent(req.rawBody, signature);
  } catch (err) {
    console.error("Webhook inválido:", err.message);
    return res.status(400).json({ error: `Webhook inválido: ${err.message}` });
  }

  const db = getDB();

  try {
    switch (event.type) {

      // Pago único exitoso
      case "payment_intent.succeeded": {
        const pi = event.data.object;
        console.log(`✅ Pago exitoso: ${pi.id} — $${pi.amount / 100}`);
        // Aquí puedes activar acceso, enviar recibo, etc.
        break;
      }

      // Pago único fallido
      case "payment_intent.payment_failed": {
        const pi = event.data.object;
        console.warn(`❌ Pago fallido: ${pi.id} — ${pi.last_payment_error?.message}`);
        break;
      }

      // Suscripción activada o renovada
      case "invoice.payment_succeeded": {
        const invoice = event.data.object;
        if (invoice.subscription) {
          await db.query(
            `UPDATE subscriptions SET status = 'active', current_period_end = $1
             WHERE stripe_subscription_id = $2`,
            [new Date(invoice.lines.data[0]?.period?.end * 1000), invoice.subscription]
          );
          console.log(`✅ Suscripción renovada: ${invoice.subscription}`);
        }
        break;
      }

      // Fallo en pago de suscripción
      case "invoice.payment_failed": {
        const invoice = event.data.object;
        if (invoice.subscription) {
          await db.query(
            "UPDATE subscriptions SET status = 'past_due' WHERE stripe_subscription_id = $1",
            [invoice.subscription]
          );
          console.warn(`⚠️ Pago de suscripción fallido: ${invoice.subscription}`);
          // Aquí puedes enviar email de alerta al usuario
        }
        break;
      }

      // Suscripción cancelada
      case "customer.subscription.deleted": {
        const sub = event.data.object;
        await db.query(
          "UPDATE subscriptions SET status = 'canceled' WHERE stripe_subscription_id = $1",
          [sub.id]
        );
        console.log(`🚫 Suscripción cancelada: ${sub.id}`);
        break;
      }

      // Suscripción actualizada (cambio de plan, trial terminado, etc.)
      case "customer.subscription.updated": {
        const sub = event.data.object;
        await db.query(
          `UPDATE subscriptions SET status = $1, current_period_end = $2
           WHERE stripe_subscription_id = $3`,
          [sub.status, new Date(sub.current_period_end * 1000), sub.id]
        );
        console.log(`🔄 Suscripción actualizada: ${sub.id} → ${sub.status}`);
        break;
      }

      default:
        console.log(`Evento no manejado: ${event.type}`);
    }

    res.json({ received: true });
  } catch (err) {
    console.error("Error procesando webhook:", err);
    res.status(500).json({ error: "Error procesando evento" });
  }
});

module.exports = router;
