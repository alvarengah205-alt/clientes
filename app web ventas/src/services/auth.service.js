const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const AppError = require('../utils/AppError');

class AuthService {
  /**
   * Registrar un nuevo usuario
   */
  static async register({ email, password, name }) {
    // Verificar si el usuario ya existe
    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      throw new AppError('El email ya está registrado', 409);
    }

    // Hashear contraseña
    const passwordHash = await bcrypt.hash(password, 12);

    // Crear usuario
    const user = await User.create({
      email,
      password: passwordHash,
      name,
      role: 'user'
    });

    // Generar tokens
    const tokens = this.generateTokens(user.id);

    // Guardar refresh token en DB
    await RefreshToken.create({
      userId: user.id,
      token: tokens.refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 días
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      },
      ...tokens
    };
  }

  /**
   * Iniciar sesión
   */
  static async login({ email, password }) {
    // Buscar usuario
    const user = await User.findByEmail(email);
    if (!user) {
      throw new AppError('Credenciales inválidas', 401);
    }

    // Verificar contraseña
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      throw new AppError('Credenciales inválidas', 401);
    }

    // Verificar que el usuario está activo
    if (!user.is_active) {
      throw new AppError('El usuario está inactivo', 401);
    }

    // Generar tokens
    const tokens = this.generateTokens(user.id);

    // Guardar refresh token en DB
    await RefreshToken.create({
      userId: user.id,
      token: tokens.refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 días
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      },
      ...tokens
    };
  }

  /**
   * Refresh token
   */
  static async refreshToken(refreshToken) {
    // Buscar refresh token en DB
    const tokenRecord = await RefreshToken.findByToken(refreshToken);
    if (!tokenRecord) {
      throw new AppError('Token inválido o expirado', 401);
    }

    // Verificar expiración
    if (new Date(tokenRecord.expires_at) < new Date()) {
      await RefreshToken.revoke(refreshToken);
      throw new AppError('Token expirado', 401);
    }

    // Revocar token anterior
    await RefreshToken.revoke(refreshToken);

    // Generar nuevos tokens
    const tokens = this.generateTokens(tokenRecord.user_id);

    // Guardar nuevo refresh token
    await RefreshToken.create({
      userId: tokenRecord.user_id,
      token: tokens.refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });

    return tokens;
  }

  /**
   * Logout - revocar todos los tokens del usuario
   */
  static async logout(userId) {
    await RefreshToken.revokeAllForUser(userId);
  }

  /**
   * Generar access y refresh tokens
   */
  static generateTokens(userId) {
    const accessToken = jwt.sign(
      { userId },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
    );

    const refreshToken = uuidv4();

    return {
      accessToken,
      refreshToken
    };
  }

  /**
   * Cambiar contraseña
   */
  static async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('Usuario no encontrado', 404);
    }

    // Obtener usuario con password hash
    const userWithEmail = await User.findByEmail(user.email);
    
    // Verificar contraseña actual
    const isValid = await bcrypt.compare(currentPassword, userWithEmail.password_hash);
    if (!isValid) {
      throw new AppError('Contraseña actual incorrecta', 400);
    }

    // Hashear nueva contraseña
    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    // Actualizar contraseña
    await User.update(userId, { password_hash: newPasswordHash });

    // Revocar todos los refresh tokens para forzar re-login
    await RefreshToken.revokeAllForUser(userId);

    return { message: 'Contraseña actualizada correctamente' };
  }
}

module.exports = AuthService;
