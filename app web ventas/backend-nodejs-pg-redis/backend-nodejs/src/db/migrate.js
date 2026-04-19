const { pool } = require('../config/database');
const logger   = require('../utils/logger');

const migrations = [
  {
    version: 1,
    name: 'create_extensions',
    up: `
      CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
      CREATE EXTENSION IF NOT EXISTS "pgcrypto";
    `,
  },
  {
    version: 2,
    name: 'create_users_table',
    up: `
      CREATE TABLE IF NOT EXISTS users (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name        VARCHAR(100)  NOT NULL,
        email       VARCHAR(255)  NOT NULL UNIQUE,
        password    VARCHAR(255)  NOT NULL,
        role        VARCHAR(50)   NOT NULL DEFAULT 'user',
        is_active   BOOLEAN       NOT NULL DEFAULT true,
        avatar_url  TEXT,
        last_login  TIMESTAMPTZ,
        created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_users_email    ON users(email);
      CREATE INDEX IF NOT EXISTS idx_users_role     ON users(role);
      CREATE INDEX IF NOT EXISTS idx_users_active   ON users(is_active);
    `,
  },
  {
    version: 3,
    name: 'create_refresh_tokens_table',
    up: `
      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id     UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token       TEXT         NOT NULL UNIQUE,
        ip_address  INET,
        user_agent  TEXT,
        expires_at  TIMESTAMPTZ  NOT NULL,
        revoked     BOOLEAN      NOT NULL DEFAULT false,
        created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user    ON refresh_tokens(user_id);
      CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token   ON refresh_tokens(token);
      CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires ON refresh_tokens(expires_at);
    `,
  },
  {
    version: 4,
    name: 'create_audit_log_table',
    up: `
      CREATE TABLE IF NOT EXISTS audit_log (
        id          BIGSERIAL    PRIMARY KEY,
        user_id     UUID         REFERENCES users(id) ON DELETE SET NULL,
        action      VARCHAR(100) NOT NULL,
        entity      VARCHAR(100),
        entity_id   UUID,
        ip_address  INET,
        user_agent  TEXT,
        metadata    JSONB,
        created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_audit_user      ON audit_log(user_id);
      CREATE INDEX IF NOT EXISTS idx_audit_action    ON audit_log(action);
      CREATE INDEX IF NOT EXISTS idx_audit_created   ON audit_log(created_at);
    `,
  },
  {
    version: 5,
    name: 'create_updated_at_trigger',
    up: `
      CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
      END;
      $$ language 'plpgsql';

      DROP TRIGGER IF EXISTS set_updated_at ON users;
      CREATE TRIGGER set_updated_at
        BEFORE UPDATE ON users
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    `,
  },
];

const runMigrations = async () => {
  const client = await pool.connect();
  try {
    // Tabla de control de migraciones
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version    INT PRIMARY KEY,
        name       VARCHAR(255) NOT NULL,
        applied_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      );
    `);

    const { rows } = await client.query('SELECT version FROM schema_migrations');
    const applied = new Set(rows.map(r => r.version));

    for (const migration of migrations) {
      if (applied.has(migration.version)) {
        logger.info(`  ↳ [v${migration.version}] ${migration.name} — ya aplicada`);
        continue;
      }
      logger.info(`  ↳ [v${migration.version}] ${migration.name} — aplicando...`);
      await client.query('BEGIN');
      await client.query(migration.up);
      await client.query(
        'INSERT INTO schema_migrations (version, name) VALUES ($1, $2)',
        [migration.version, migration.name]
      );
      await client.query('COMMIT');
      logger.info(`     ✅ Migración v${migration.version} completada`);
    }

    logger.info('✅ Todas las migraciones aplicadas');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    logger.error('❌ Error en migración:', err.message);
    throw err;
  } finally {
    client.release();
  }
};

module.exports = { runMigrations };
