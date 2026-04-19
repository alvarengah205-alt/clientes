const AppError = require('../utils/AppError');

// Simulación de base de datos (reemplazar con tu ORM/DB real)
const users = [];

const findAll = async ({ page, limit }) => {
  const start = (page - 1) * limit;
  const data = users.slice(start, start + limit).map(({ password, ...u }) => u);
  return { data, total: users.length, page, limit };
};

const findById = async (id) => {
  const user = users.find(u => u.id === id);
  if (!user) return null;
  const { password, ...safeUser } = user;
  return safeUser;
};

const update = async (id, updates) => {
  const index = users.findIndex(u => u.id === id);
  if (index === -1) throw new AppError('Usuario no encontrado', 404);

  const { password, ...safeUpdates } = updates;
  users[index] = { ...users[index], ...safeUpdates };
  const { password: _, ...safeUser } = users[index];
  return safeUser;
};

const remove = async (id) => {
  const index = users.findIndex(u => u.id === id);
  if (index === -1) throw new AppError('Usuario no encontrado', 404);
  users.splice(index, 1);
};

module.exports = { findAll, findById, update, remove };
