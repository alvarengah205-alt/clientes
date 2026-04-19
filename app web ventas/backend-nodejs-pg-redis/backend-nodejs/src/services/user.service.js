const UserModel      = require('../models/user.model');
const SessionService = require('./session.service');
const AppError       = require('../utils/AppError');

const CACHE_TTL = 5 * 60; // 5 minutos

const UserService = {

  async findAll(filters) {
    const cacheKey = `users:list:${JSON.stringify(filters)}`;
    const cached = await SessionService.cacheGet(cacheKey);
    if (cached) return { ...cached, fromCache: true };

    const result = await UserModel.findAll(filters);
    await SessionService.cacheSet(cacheKey, result, CACHE_TTL);
    return result;
  },

  async findById(id) {
    const cacheKey = `users:${id}`;
    const cached = await SessionService.cacheGet(cacheKey);
    if (cached) return cached;

    const user = await UserModel.findById(id);
    if (!user) throw new AppError('Usuario no encontrado', 404);

    await SessionService.cacheSet(cacheKey, user, CACHE_TTL);
    return user;
  },

  async update(id, fields) {
    const user = await UserModel.update(id, fields);
    if (!user) throw new AppError('Usuario no encontrado', 404);

    // Invalidar cache
    await SessionService.cacheDel(`users:${id}`);

    return user;
  },

  async remove(id) {
    const deleted = await UserModel.delete(id);
    if (!deleted) throw new AppError('Usuario no encontrado', 404);

    // Invalidar cache y sesiones del usuario
    await Promise.all([
      SessionService.cacheDel(`users:${id}`),
      SessionService.destroyAllForUser(id),
    ]);
  },
};

module.exports = UserService;
