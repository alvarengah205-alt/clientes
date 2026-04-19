const express = require('express');
const router = express.Router();
const UserService = require('../services/user.service');
const authenticate = require('../middleware/authenticate');

/**
 * GET /api/users/me
 * Obtener perfil del usuario autenticado
 */
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const profile = await UserService.getProfile(req.user.userId);
    
    res.json({
      success: true,
      data: profile
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/users/me
 * Actualizar perfil del usuario autenticado
 */
router.put('/me', authenticate, async (req, res, next) => {
  try {
    const updatedProfile = await UserService.updateProfile(
      req.user.userId,
      req.body
    );
    
    res.json({
      success: true,
      message: 'Perfil actualizado exitosamente',
      data: updatedProfile
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/users/me
 * Eliminar cuenta del usuario autenticado
 */
router.delete('/me', authenticate, async (req, res, next) => {
  try {
    const result = await UserService.deleteAccount(req.user.userId);
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
