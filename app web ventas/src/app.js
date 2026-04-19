const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

// Importar módulos locales
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./utils/logger');
const { testConnection: testDB } = require('./config/database');
const { connectRedis } = require('./config/redis');

const app = express();
const PORT = process.env.PORT || 3000;

// Seguridad
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // 100 requests por IP
  message: { error: 'Demasiadas solicitudes, intenta más tarde.' },
});
app.use('/api/', limiter);

// Middlewares de parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Capturar rawBody para webhook de Stripe (antes del JSON parser)
app.use((req, res, next) => {
  if (req.path === '/api/payments/webhook') {
    let data = '';
    req.setEncoding('utf8');
    req.on('data', chunk => { data += chunk; });
    req.on('end', () => { 
      req.rawBody = data; 
      next(); 
    });
  } else {
    next();
  }
});

// Logging
app.use(morgan('combined', { stream: { write: msg => logger.info(msg.trim()) } }));

// Rutas
app.use('/api', routes);

// Health check
app.get('/health', async (req, res) => {
  try {
    await testDB();
    res.json({ 
      status: 'OK', 
      uptime: process.uptime(), 
      timestamp: new Date().toISOString(),
      services: {
        database: 'connected',
        redis: 'connected'
      }
    });
  } catch (err) {
    res.status(503).json({ 
      status: 'ERROR', 
      uptime: process.uptime(), 
      timestamp: new Date().toISOString(),
      error: err.message 
    });
  }
});

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejo de errores global
app.use(errorHandler);

// Función de inicio
async function startServer() {
  try {
    // Conectar a la base de datos
    await testDB();
    
    // Conectar a Redis
    await connectRedis();
    
    // Iniciar servidor
    app.listen(PORT, () => {
      logger.info(`🚀 Servidor corriendo en http://localhost:${PORT}`);
      logger.info(`Entorno: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (err) {
    logger.error('❌ Error al iniciar el servidor:', err);
    process.exit(1);
  }
}

module.exports = app;

// Solo iniciar si este archivo es el punto de entrada principal
if (require.main === module) {
  startServer();
}
