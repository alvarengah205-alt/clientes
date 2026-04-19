const jwt        = require('jsonwebtoken');
const AuthService = require('../services/auth.service');

const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Verificar que la sesión existe en Redis (no está en blacklist)
    const session = await AuthService.validateSession(decoded.jti);
    if (!session) {
      return res.status(401).json({ error: 'Sesión expirada o cerrada' });
    }

    req.user = { ...decoded, sessionId: decoded.jti };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expirado' });
    }
    res.status(401).json({ error: 'Token inválido' });
  }
};

module.exports = authenticate;
