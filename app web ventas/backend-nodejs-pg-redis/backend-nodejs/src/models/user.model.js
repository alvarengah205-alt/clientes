const { query, withTransaction } = require('../config/database');

const UserModel = {

  async findById(id) {
    const { rows } = await query(
      `SELECT id, name, email, role, is_active, avatar_url, last_login, created_at, updated_at
       FROM users WHERE id = $1`,
      [id]
    );
    return rows[0] || null;
  },

  async findByEmail(email) {
    const { rows } = await query(
      `SELECT * FROM users WHERE email = $1`,
      [email.toLowerCase()]
    );
    return rows[0] || null;
  },

  async findAll({ page = 1, limit = 10, role, isActive, search } = {}) {
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];
    let i = 1;

    if (role)     { conditions.push(`role = $${i++}`);       params.push(role); }
    if (isActive !== undefined) { conditions.push(`is_active = $${i++}`); params.push(isActive); }
    if (search)   { conditions.push(`(name ILIKE $${i} OR email ILIKE $${i})`); params.push(`%${search}%`); i++; }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [dataRes, countRes] = await Promise.all([
      query(
        `SELECT id, name, email, role, is_active, avatar_url, last_login, created_at
         FROM users ${where} ORDER BY created_at DESC LIMIT $${i} OFFSET $${i+1}`,
        [...params, limit, offset]
      ),
      query(`SELECT COUNT(*) FROM users ${where}`, params),
    ]);

    return {
      data:  dataRes.rows,
      total: parseInt(countRes.rows[0].count),
      page,
      limit,
      pages: Math.ceil(parseInt(countRes.rows[0].count) / limit),
    };
  },

  async create({ name, email, password, role = 'user' }) {
    const { rows } = await query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, is_active, created_at`,
      [name, email.toLowerCase(), password, role]
    );
    return rows[0];
  },

  async update(id, fields) {
    const allowed = ['name', 'email', 'avatar_url', 'is_active', 'role'];
    const updates = Object.entries(fields).filter(([k]) => allowed.includes(k));
    if (!updates.length) throw new Error('Sin campos válidos para actualizar');

    const setClauses = updates.map(([k], i) => `${k} = $${i + 2}`).join(', ');
    const values     = updates.map(([, v]) => v);

    const { rows } = await query(
      `UPDATE users SET ${setClauses}
       WHERE id = $1
       RETURNING id, name, email, role, is_active, avatar_url, updated_at`,
      [id, ...values]
    );
    return rows[0] || null;
  },

  async updateLastLogin(id) {
    await query(`UPDATE users SET last_login = NOW() WHERE id = $1`, [id]);
  },

  async updatePassword(id, hashedPassword) {
    await query(`UPDATE users SET password = $2 WHERE id = $1`, [id, hashedPassword]);
  },

  async delete(id) {
    const { rowCount } = await query(`DELETE FROM users WHERE id = $1`, [id]);
    return rowCount > 0;
  },

  async existsByEmail(email) {
    const { rows } = await query(
      `SELECT 1 FROM users WHERE email = $1`,
      [email.toLowerCase()]
    );
    return rows.length > 0;
  },
};

module.exports = UserModel;
