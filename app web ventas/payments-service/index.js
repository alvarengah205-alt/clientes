require("dotenv").config();
const express = require("express");
const helmet  = require("helmet");

const authRoutes     = require("./routes/auth");
const apiRoutes      = require("./routes/api");
const paymentRoutes  = require("./routes/payments");
const { connectDB }    = require("./db");
const { connectRedis } = require("./cache");

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middlewares globales ─────────────────────────────
app.use(helmet());

// Captura rawBody para verificar firma del webhook de Stripe
app.use((req, res, next) => {
  if (req.path === "/payments/webhook") {
    let data = "";
    req.setEncoding("utf8");
    req.on("data", chunk => { data += chunk; });
    req.on("end", () => { req.rawBody = data; next(); });
  } else {
    express.json()(req, res, next);
  }
});

app.use(express.urlencoded({ extended: true }));

// ── Rutas ────────────────────────────────────────────
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/auth",     authRoutes);
app.use("/api",      apiRoutes);
app.use("/payments", paymentRoutes);

// ── 404 ──────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: "Ruta no encontrada" });
});

// ── Error handler ────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Error interno del servidor" });
});

// ── Arranque ─────────────────────────────────────────
async function start() {
  try {
    await connectDB();
    await connectRedis();
    app.listen(PORT, () => {
      console.log(`✅ Servidor corriendo en puerto ${PORT}`);
    });
  } catch (err) {
    console.error("❌ Error al iniciar:", err);
    process.exit(1);
  }
}

start();
