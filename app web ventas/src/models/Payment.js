const { query } = require('../config/database');

class Payment {
  static async create({ userId, amount, currency, stripePaymentIntentId, status, type = 'one_time' }) {
    const result = await query(
      `INSERT INTO payments (user_id, amount, currency, stripe_payment_intent_id, status, type) 
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING *`,
      [userId, amount, currency, stripePaymentIntentId, status, type]
    );
    return result.rows[0];
  }

  static async findByUserId(userId, limit = 20, offset = 0) {
    const result = await query(
      `SELECT * FROM payments 
       WHERE user_id = $1 
       ORDER BY created_at DESC 
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );
    return result.rows;
  }

  static async findByStripeId(stripePaymentIntentId) {
    const result = await query(
      'SELECT * FROM payments WHERE stripe_payment_intent_id = $1',
      [stripePaymentIntentId]
    );
    return result.rows[0];
  }

  static async updateStatus(stripePaymentIntentId, status) {
    const result = await query(
      `UPDATE payments SET status = $2, updated_at = NOW() 
       WHERE stripe_payment_intent_id = $1 
       RETURNING *`,
      [stripePaymentIntentId, status]
    );
    return result.rows[0];
  }

  static async getTotalByUser(userId) {
    const result = await query(
      `SELECT COALESCE(SUM(amount), 0) as total, COUNT(*) as count
       FROM payments 
       WHERE user_id = $1 AND status = 'succeeded'`,
      [userId]
    );
    return result.rows[0];
  }
}

module.exports = Payment;
