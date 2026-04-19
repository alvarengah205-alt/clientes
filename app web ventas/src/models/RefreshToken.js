const { query } = require('../config/database');

class RefreshToken {
  static async create({ userId, token, expiresAt }) {
    const result = await query(
      `INSERT INTO refresh_tokens (user_id, token, expires_at) 
       VALUES ($1, $2, $3) 
       RETURNING id, user_id, token, expires_at, created_at`,
      [userId, token, expiresAt]
    );
    return result.rows[0];
  }

  static async findByToken(token) {
    const result = await query(
      `SELECT rt.id, rt.user_id, rt.token, rt.expires_at, rt.created_at, u.is_active
       FROM refresh_tokens rt
       JOIN users u ON rt.user_id = u.id
       WHERE rt.token = $1 AND rt.revoked = false`,
      [token]
    );
    return result.rows[0];
  }

  static async revoke(token) {
    const result = await query(
      `UPDATE refresh_tokens SET revoked = true, revoked_at = NOW() 
       WHERE token = $1 
       RETURNING id`,
      [token]
    );
    return result.rows[0];
  }

  static async revokeAllForUser(userId) {
    await query(
      `UPDATE refresh_tokens SET revoked = true, revoked_at = NOW() 
       WHERE user_id = $1 AND revoked = false`,
      [userId]
    );
  }

  static async deleteExpired() {
    const result = await query(
      `DELETE FROM refresh_tokens WHERE expires_at < NOW() OR revoked = true`
    );
    return result.rowCount;
  }
}

module.exports = RefreshToken;
