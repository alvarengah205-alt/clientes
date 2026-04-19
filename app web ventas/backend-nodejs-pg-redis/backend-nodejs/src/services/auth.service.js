const bcrypt      = require('bcryptjs');
const jwt         = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const UserModel         = require('../models/user.model');
const RefreshTokenModel = require('../models/refreshToken.model');
const SessionService    = require('./session.service');
const AppError          = require('../utils/AppError');
const logger            = require('../utils/logger');

const SALT_ROUNDS    = 12;
const MAX_ATTEMPTS   = 5;
const LOCKOUT_WINDOW = 900; // 15 minutos

const generateAccessToken = (user) => {
  const jti = uuidv4();
  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role, jti },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
  return { token, jti };
};

const AuthService = {

  async register({ name, email, password }) {
    const exists = await UserModel.existsByEmail(email);
    if (exists) throw new AppError('El email ya está registrado', 409);

    const hashed = await bcrypt.hash(password, SALT_ROUNDS);
    const user   = await UserModel.create({ name, email, password: hashed });

    logger.info(`Nuevo usuario registrado: ${email}`);
    return user;
  },

  async login({ email, password, ipAddress, userAgent }) {
    // Verificar bloqueo por intentos fallidos
    const attempts = await SessionService.getAttempts(`login:${email}`);
    if (attempts >= MAX_ATTEMPTS) {
      throw new AppError('Cuenta bloqueada temporalmente por múltiples intentos fallidos. Espera 15 minutos.', 429);
    }

    const user = await UserModel.findByEmail(email);
    if (!user || !user.is_active) {
      await SessionService.incrementAttempts(`login:${email}`, LOCKOUT_WINDOW);
      throw new AppError('Credenciales incorrectas', 401);
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      const count = await SessionService.incrementAttempts(`login:${email}`, LOCKOUT_WINDOW);
      const remaining = MAX_ATTEMPTS - count;
      throw new AppError(
        remaining > 0
          ? `Credenciales incorrectas. ${remaining} intento(s) restantes`
          : 'Cuenta bloqueada temporalmente',
        401
      );
    }

    // Login exitoso: limpiar intentos fallidos
    await SessionService.clearAttempts(`login:${email}`);

    // Generar tokens
    const { token: accessToken, jti } = generateAccessToken(user);
    const refreshTokenRecord = await RefreshTokenModel.create({ userId: user.id, ipAddress, userAgent });

    // Guardar sesión en Redis
    const ttlSeconds = 15 * 60;
    await SessionService.set(jti, {
      userId:    user.id,
      email:     user.email,
      role:      user.role,
      ipAddress,
      userAgent,
      loginAt:   new Date().toISOString(),
    }, ttlSeconds);

    // Actualizar último login en PostgreSQL
    await UserModel.updateLastLogin(user.id);

    const { password: _, ...safeUser } = user;
    return { accessToken, refreshToken: refreshTokenRecord.token, user: safeUser };
  },

  async logout({ jti, userId, refreshToken }) {
    // Añadir access token a la blacklist
    if (jti) {
      await SessionService.blacklist(jti, 15 * 60);
      await SessionService.destroy(jti);
    }

    // Revocar refresh token en PostgreSQL
    if (refreshToken) {
      await RefreshTokenModel.revoke(refreshToken);
    }
  },

  async logoutAll(userId) {
    await SessionService.destroyAllForUser(userId);
    const revoked = await RefreshTokenModel.revokeAllForUser(userId);
    logger.info(`Sesiones cerradas para usuario ${userId}: ${revoked} refresh tokens revocados`);
    return revoked;
  },

  async refreshAccessToken(refreshToken) {
    const record = await RefreshTokenModel.findByToken(refreshToken);
    if (!record) throw new AppError('Refresh token inválido o expirado', 401);

    const user = await UserModel.findById(record.user_id);
    if (!user || !user.is_active) throw new AppError('Usuario no disponible', 401);

    const { token: accessToken, jti } = generateAccessToken(user);

    await SessionService.set(jti, {
      userId:  user.id,
      email:   user.email,
      role:    user.role,
      loginAt: new Date().toISOString(),
    }, 15 * 60);

    return { accessToken };
  },

  async validateSession(jti) {
    const blacklisted = await SessionService.isBlacklisted(jti);
    if (blacklisted) return null;
    return SessionService.get(jti);
  },
};

module.exports = AuthService;
