const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const AppError = require('../utils/AppError');

// Simulación de base de datos (reemplazar con tu ORM/DB real)
const users = [];

const register = async ({ name, email, password }) => {
  const exists = users.find(u => u.email === email);
  if (exists) throw new AppError('El email ya está registrado', 409);

  const hashedPassword = await bcrypt.hash(password, 12);
  const user = { id: Date.now().toString(), name, email, password: hashedPassword, role: 'user' };
  users.push(user);

  const { password: _, ...safeUser } = user;
  return safeUser;
};

const login = async ({ email, password }) => {
  const user = users.find(u => u.email === email);
  if (!user) throw new AppError('Credenciales incorrectas', 401);

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) throw new AppError('Credenciales incorrectas', 401);

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  const refreshToken = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '30d' });

  const { password: _, ...safeUser } = user;
  return { token, refreshToken, user: safeUser };
};

const refreshToken = async (token) => {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const newToken = jwt.sign({ id: decoded.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    return { token: newToken };
  } catch {
    throw new AppError('Refresh token inválido', 401);
  }
};

module.exports = { register, login, refreshToken };
