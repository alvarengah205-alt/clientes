const express  = require('express');
const cors     = require('cors');
const helmet   = require('helmet');
const morgan   = require('morgan');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const routes       = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const logger       = require('./utils/logger');
const { testConnection: testDB } = require('./config/database');
const { testConnection: testRedis } = require('./config/redis');
const { runMigrations } = require('./db/migrate');

const app  = express();
const PORT = process.env.PORT || 3000;

// Seguridad
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Rate Limiting
app.use('/api/', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Demasiadas solicitudes, intenta más tarde.' },
}));

// Middlewares
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('combined', { stream: { write: msg => logger.info(msg.trim()) } }));

// Rutas
app.use('/api', routes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejo de errores global
app.use(errorHandler);

// Inicio del servidor
const start = async () => {
  try {
    logger.info('Conectando a servicios...');
    await testDB();
    await testRedis();
    logger.info('Ejecutando migraciones...');
    await runMigrations();

    app.listen(PORT, () => {
      logger.info(`🚀 Servidor en http://localhost:${PORT}`);
      logger.info(`📦 Entorno: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (err) {
    logger.error('Error al iniciar el servidor:', err.message);
    process.exit(1);
  }
};

start();

module.exports = app;
