const { createClient } = require('redis');
const logger = require('../utils/logger');

let client = null;

const getClient = async () => {
  if (client && client.isOpen) return client;

  client = createClient({
    socket: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT) || 6379,
      reconnectStrategy: (retries) => {
        if (retries > 10) {
          logger.error('Redis: demasiados reintentos, abortando');
          return new Error('Máximo de reintentos alcanzado');
        }
        const delay = Math.min(retries * 100, 3000);
        logger.warn(`Redis: reintento #${retries}, esperando ${delay}ms`);
        return delay;
      },
    },
    password: process.env.REDIS_PASSWORD || undefined,
    database: parseInt(process.env.REDIS_DB) || 0,
  });

  client.on('connect',       () => logger.info('✅ Redis conectado'));
  client.on('reconnecting',  () => logger.warn('Redis reconectando...'));
  client.on('error',  (err) => logger.error(`Error en Redis: ${err.message}`));

  await client.connect();
  return client;
};

const testConnection = async () => {
  try {
    const c = await getClient();
    await c.ping();
    logger.info('✅ Redis ping exitoso');
  } catch (err) {
    logger.error('❌ Error conectando a Redis:', err.message);
    throw err;
  }
};

module.exports = { getClient, testConnection };
