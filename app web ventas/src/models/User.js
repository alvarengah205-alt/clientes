const { query } = require('../config/database');

class User {
  static async create({ email, password, name, role = 'user' }) {
    const result = await query(
      `INSERT INTO users (email, password_hash, name, role) 
       VALUES ($1, $2, $3, $4) 
       RETURNING id, email, name, role, is_active, created_at`,
      [email, password, name, role]
    );
    return result.rows[0];
  }

  static async findById(id) {
    const result = await query(
      'SELECT id, email, name, role, is_active, stripe_customer_id, created_at, updated_at FROM users WHERE id = $1',
      [id]
    );
    return result.rows[0];
  }

  static async findByEmail(email) {
    const result = await query(
      'SELECT id, email, password_hash, name, role, is_active, stripe_customer_id FROM users WHERE email = $1',
      [email]
    );
    return result.rows[0];
  }

  static async update(id, data) {
    const fields = [];
    const values = [];
    let idx = 1;

    if (data.name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(data.name);
    }
    if (data.email !== undefined) {
      fields.push(`email = $${idx++}`);
      values.push(data.email);
    }
    if (data.password_hash !== undefined) {
      fields.push(`password_hash = $${idx++}`);
      values.push(data.password_hash);
    }
    if (data.stripe_customer_id !== undefined) {
      fields.push(`stripe_customer_id = $${idx++}`);
      values.push(data.stripe_customer_id);
    }

    if (fields.length === 0) {
      throw new Error('No hay campos para actualizar');
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx} 
       RETURNING id, email, name, role, is_active, updated_at`,
      values
    );
    return result.rows[0];
  }

  static async deactivate(id) {
    const result = await query(
      `UPDATE users SET is_active = false, updated_at = NOW() 
       WHERE id = $1 
       RETURNING id, email`,
      [id]
    );
    return result.rows[0];
  }
}

module.exports = User;
