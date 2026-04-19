-- Agregar columna stripe_customer_id a users
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer_id VARCHAR(255);

-- Tabla de suscripciones
CREATE TABLE IF NOT EXISTS subscriptions (
  id                       SERIAL PRIMARY KEY,
  user_id                  INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  stripe_subscription_id   VARCHAR(255) UNIQUE NOT NULL,
  price_id                 VARCHAR(255) NOT NULL,
  status                   VARCHAR(50) NOT NULL DEFAULT 'incomplete',
  -- Valores posibles: incomplete, active, past_due, canceled, canceling, trialing
  current_period_end       TIMESTAMP,
  created_at               TIMESTAMP DEFAULT NOW(),
  updated_at               TIMESTAMP DEFAULT NOW()
);

-- Tabla de pagos únicos (historial)
CREATE TABLE IF NOT EXISTS payments (
  id                 SERIAL PRIMARY KEY,
  user_id            INTEGER REFERENCES users(id) ON DELETE SET NULL,
  stripe_payment_id  VARCHAR(255) UNIQUE NOT NULL,
  amount             INTEGER NOT NULL,   -- en centavos
  currency           VARCHAR(10) NOT NULL DEFAULT 'usd',
  status             VARCHAR(50) NOT NULL,
  metadata           JSONB,
  created_at         TIMESTAMP DEFAULT NOW()
);

-- Índices para búsquedas frecuentes
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status  ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_payments_user_id      ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_users_stripe_customer ON users(stripe_customer_id);
