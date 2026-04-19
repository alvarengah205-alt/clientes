const { query } = require('../config/database');

class Subscription {
  static async create({ userId, stripeSubscriptionId, priceId, status, currentPeriodEnd }) {
    const result = await query(
      `INSERT INTO subscriptions (user_id, stripe_subscription_id, price_id, status, current_period_end) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING *`,
      [userId, stripeSubscriptionId, priceId, status, currentPeriodEnd]
    );
    return result.rows[0];
  }

  static async findByUserId(userId) {
    const result = await query(
      'SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    return result.rows;
  }

  static async findActiveByUserId(userId) {
    const result = await query(
      `SELECT * FROM subscriptions 
       WHERE user_id = $1 AND status IN ('active', 'trialing') 
       ORDER BY created_at DESC 
       LIMIT 1`,
      [userId]
    );
    return result.rows[0];
  }

  static async findByStripeId(stripeSubscriptionId) {
    const result = await query(
      'SELECT * FROM subscriptions WHERE stripe_subscription_id = $1',
      [stripeSubscriptionId]
    );
    return result.rows[0];
  }

  static async updateStatus(stripeSubscriptionId, status, currentPeriodEnd = null) {
    const fields = ['status = $2', 'updated_at = NOW()'];
    const values = [stripeSubscriptionId, status];
    let idx = 3;

    if (currentPeriodEnd) {
      fields.push(`current_period_end = $${idx++}`);
      values.push(currentPeriodEnd);
    }

    const result = await query(
      `UPDATE subscriptions SET ${fields.join(', ')} WHERE stripe_subscription_id = $1 
       RETURNING *`,
      values
    );
    return result.rows[0];
  }

  static async upsert({ userId, stripeSubscriptionId, priceId, status, currentPeriodEnd }) {
    const result = await query(
      `INSERT INTO subscriptions (user_id, stripe_subscription_id, price_id, status, current_period_end)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id) DO UPDATE
       SET stripe_subscription_id = $2, price_id = $3, status = $4, current_period_end = $5, updated_at = NOW()
       RETURNING *`,
      [userId, stripeSubscriptionId, priceId, status, currentPeriodEnd]
    );
    return result.rows[0];
  }

  static async cancel(stripeSubscriptionId) {
    const result = await query(
      `UPDATE subscriptions SET status = 'canceling', updated_at = NOW() 
       WHERE stripe_subscription_id = $1 
       RETURNING *`,
      [stripeSubscriptionId]
    );
    return result.rows[0];
  }
}

module.exports = Subscription;
