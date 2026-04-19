const User = require('../models/User');
const AppError = require('../utils/AppError');

class UserService {
  /**
   * Obtener perfil de usuario
   */
  static async getProfile(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('Usuario no encontrado', 404);
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.is_active,
      stripeCustomerId: user.stripe_customer_id,
      createdAt: user.created_at,
      updatedAt: user.updated_at
    };
  }

  /**
   * Actualizar perfil de usuario
   */
  static async updateProfile(userId, data) {
    const allowedFields = ['name', 'email'];
    const updateData = {};

    for (const field of allowedFields) {
      if (data[field] !== undefined) {
        updateData[field] = data[field];
      }
    }

    // Si se actualiza el email, verificar que no exista
    if (updateData.email) {
      const existingUser = await User.findByEmail(updateData.email);
      if (existingUser && existingUser.id !== userId) {
        throw new AppError('El email ya está en uso', 409);
      }
    }

    const updatedUser = await User.update(userId, updateData);
    if (!updatedUser) {
      throw new AppError('Error al actualizar perfil', 500);
    }

    return {
      id: updatedUser.id,
      email: updatedUser.email,
      name: updatedUser.name,
      role: updatedUser.role,
      isActive: updatedUser.is_active,
      updatedAt: updatedUser.updated_at
    };
  }

  /**
   * Eliminar cuenta de usuario (soft delete)
   */
  static async deleteAccount(userId) {
    const user = await User.deactivate(userId);
    if (!user) {
      throw new AppError('Error al eliminar cuenta', 500);
    }

    return { message: 'Cuenta eliminada correctamente' };
  }

  /**
   * Obtener todos los usuarios (solo admin)
   */
  static async getAllUsers(page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    
    // TODO: Implementar cuando se necesite paginación completa
    // Por ahora solo retornamos un error si se llama desde un usuario no admin
    throw new AppError('No autorizado', 403);
  }
}

module.exports = UserService;
