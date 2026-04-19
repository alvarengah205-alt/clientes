const AuthService = require('../services/auth.service');
const { validationResult } = require('express-validator');

const register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const user = await AuthService.register(req.body);
    res.status(201).json({ message: 'Usuario creado exitosamente', user });
  } catch (err) { next(err); }
};

const login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const result = await AuthService.login({
      ...req.body,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json(result);
  } catch (err) { next(err); }
};

const logout = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    await AuthService.logout({
      jti:          req.user?.jti,
      userId:       req.user?.id,
      refreshToken,
    });
    res.json({ message: 'Sesión cerrada exitosamente' });
  } catch (err) { next(err); }
};

const logoutAll = async (req, res, next) => {
  try {
    const count = await AuthService.logoutAll(req.user.id);
    res.json({ message: `Se cerraron todas las sesiones (${count} dispositivos)` });
  } catch (err) { next(err); }
};

const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'refreshToken requerido' });
    const tokens = await AuthService.refreshAccessToken(refreshToken);
    res.json(tokens);
  } catch (err) { next(err); }
};

module.exports = { register, login, logout, logoutAll, refreshToken };
