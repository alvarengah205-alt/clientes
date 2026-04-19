const express = require('express');
const router = express.Router();
const AuthService = require('../services/auth.service');
const AppError = require('../utils/AppError');

/**
 * POST /api/auth/register
 * Registrar un nuevo usuario
 */
router.post('/register', async (req, res, next) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      throw new AppError('Email, contraseña y nombre son requeridos', 400);
    }

    const result = await AuthService.register({ email, password, name });
    
    res.status(201).json({
      success: true,
      message: 'Usuario registrado exitosamente',
      data: result
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/login
 * Iniciar sesión
 */
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new AppError('Email y contraseña son requeridos', 400);
    }

    const result = await AuthService.login({ email, password });
    
    res.json({
      success: true,
      message: 'Login exitoso',
      data: result
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/refresh
 * Refresh token
 */
router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw new AppError('Refresh token es requerido', 400);
    }

    const tokens = await AuthService.refreshToken(refreshToken);
    
    res.json({
      success: true,
      data: tokens
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/logout
 * Logout
 */
router.post('/logout', async (req, res, next) => {
  try {
    if (!req.user) {
      throw new AppError('No autorizado', 401);
    }

    await AuthService.logout(req.user.userId);
    
    res.json({
      success: true,
      message: 'Logout exitoso'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/change-password
 * Cambiar contraseña
 */
router.post('/change-password', async (req, res, next) => {
  try {
    if (!req.user) {
      throw new AppError('No autorizado', 401);
    }

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      throw new AppError('Contraseña actual y nueva contraseña son requeridas', 400);
    }

    if (newPassword.length < 6) {
      throw new AppError('La nueva contraseña debe tener al menos 6 caracteres', 400);
    }

    const result = await AuthService.changePassword(
      req.user.userId,
      currentPassword,
      newPassword
    );
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
