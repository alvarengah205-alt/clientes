const { createClient } = require('redis');
const logger = require('../utils/logger');

let redisClient = null;

const connectRedis = async () => {
  if (redisClient) return redisClient;

  const redisUrl = process.env.REDIS_URL || `redis://${process.env.REDIS_HOST || 'localhost'}:${process.env.REDIS_PORT || 6379}`;
  
  redisClient = createClient({ url: redisUrl });

  redisClient.on('error', (err) => logger.error('❌ Error de Redis:', err));
  redisClient.on('connect', () => logger.info('✅ Redis conectado'));
  redisClient.on('reconnecting', () => logger.info('🔄 Redis reconectando...'));

  try {
    await redisClient.connect();
    logger.info('📦 Cliente Redis listo');
    return redisClient;
  } catch (err) {
    logger.error('❌ Error conectando a Redis:', err.message);
    throw err;
  }
};

const getRedis = () => {
  if (!redisClient) {
    throw new Error('Redis no está conectado. Llama a connectRedis() primero.');
  }
  return redisClient;
};

// Funciones helper para caché
const cache = {
  async get(key) {
    try {
      const value = await getRedis().get(key);
      return value ? JSON.parse(value) : null;
    } catch (err) {
      logger.error('Error obteniendo caché:', err);
      return null;
    }
  },

  async set(key, value, ttlSeconds = 3600) {
    try {
      await getRedis().setEx(key, ttlSeconds, JSON.stringify(value));
      return true;
    } catch (err) {
      logger.error('Error guardando caché:', err);
      return false;
    }
  },

  async del(key) {
    try {
      await getRedis().del(key);
      return true;
    } catch (err) {
      logger.error('Error eliminando caché:', err);
      return false;
    }
  },

  async invalidatePattern(pattern) {
    try {
      const keys = await getRedis().keys(pattern);
      if (keys.length > 0) {
        await getRedis().del(keys);
        logger.info(`🗑️ ${keys.length} claves eliminadas con patrón: ${pattern}`);
      }
      return true;
    } catch (err) {
      logger.error('Error invalidando caché:', err);
      return false;
    }
  },
};

module.exports = { connectRedis, getRedis, cache };
