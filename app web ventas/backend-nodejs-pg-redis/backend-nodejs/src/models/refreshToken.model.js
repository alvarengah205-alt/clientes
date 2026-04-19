const { query } = require('../config/database');
const crypto    = require('crypto');

const RefreshTokenModel = {

  generate() {
    return crypto.randomBytes(64).toString('hex');
  },

  async create({ userId, ipAddress, userAgent, expiresInDays = 30 }) {
    const token     = this.generate();
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

    const { rows } = await query(
      `INSERT INTO refresh_tokens (user_id, token, ip_address, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, token, expires_at`,
      [userId, token, ipAddress, userAgent, expiresAt]
    );
    return rows[0];
  },

  async findByToken(token) {
    const { rows } = await query(
      `SELECT rt.*, u.id AS user_id, u.email, u.role
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
       WHERE rt.token = $1 AND rt.revoked = false AND rt.expires_at > NOW()`,
      [token]
    );
    return rows[0] || null;
  },

  async revoke(token) {
    await query(`UPDATE refresh_tokens SET revoked = true WHERE token = $1`, [token]);
  },

  async revokeAllForUser(userId) {
    const { rowCount } = await query(
      `UPDATE refresh_tokens SET revoked = true WHERE user_id = $1 AND revoked = false`,
      [userId]
    );
    return rowCount;
  },

  async cleanExpired() {
    const { rowCount } = await query(
      `DELETE FROM refresh_tokens WHERE expires_at < NOW() OR revoked = true`
    );
    return rowCount;
  },
};

module.exports = RefreshTokenModel;
