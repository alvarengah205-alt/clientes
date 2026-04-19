const { Pool } = require('pg');
const logger = require('../utils/logger');

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME     || 'app_db',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
  max:      parseInt(process.env.DB_POOL_MAX) || 10,
  idleTimeoutMillis:    30000,
  connectionTimeoutMillis: 5000,
});

pool.on('connect', () => logger.info('Nueva conexión abierta en el pool de PostgreSQL'));
pool.on('error',  (err) => logger.error('Error inesperado en cliente PostgreSQL', err));

const query = async (text, params) => {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    logger.debug(`Query ejecutada en ${duration}ms → ${text.slice(0, 60)}`);
    return result;
  } catch (err) {
    logger.error(`Error en query: ${err.message}\nSQL: ${text}`);
    throw err;
  }
};

// Transacciones
const withTransaction = async (callback) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const testConnection = async () => {
  try {
    await pool.query('SELECT 1');
    logger.info('✅ PostgreSQL conectado correctamente');
  } catch (err) {
    logger.error('❌ Error conectando a PostgreSQL:', err.message);
    throw err;
  }
};

module.exports = { pool, query, withTransaction, testConnection };
