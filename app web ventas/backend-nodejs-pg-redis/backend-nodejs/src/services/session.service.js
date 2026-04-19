const { getClient } = require('../config/redis');

const SESSION_PREFIX  = 'session:';
const BLACKLIST_PREFIX = 'blacklist:';
const USER_SESSIONS_PREFIX = 'user_sessions:';

// TTL por defecto: 15 minutos para JWT access token
const DEFAULT_TTL = 15 * 60;

const SessionService = {

  // ── Guardar sesión (access token data) ──────────────
  async set(sessionId, data, ttlSeconds = DEFAULT_TTL) {
    const client = await getClient();
    const key = `${SESSION_PREFIX}${sessionId}`;
    await client.setEx(key, ttlSeconds, JSON.stringify(data));

    // Registrar sesión en el set del usuario
    if (data.userId) {
      const userKey = `${USER_SESSIONS_PREFIX}${data.userId}`;
      await client.sAdd(userKey, sessionId);
      await client.expire(userKey, ttlSeconds + 60);
    }
  },

  // ── Obtener sesión ───────────────────────────────────
  async get(sessionId) {
    const client = await getClient();
    const raw = await client.get(`${SESSION_PREFIX}${sessionId}`);
    return raw ? JSON.parse(raw) : null;
  },

  // ── Refrescar TTL ────────────────────────────────────
  async refresh(sessionId, ttlSeconds = DEFAULT_TTL) {
    const client = await getClient();
    await client.expire(`${SESSION_PREFIX}${sessionId}`, ttlSeconds);
  },

  // ── Eliminar sesión (logout) ─────────────────────────
  async destroy(sessionId) {
    const client = await getClient();
    const session = await this.get(sessionId);
    await client.del(`${SESSION_PREFIX}${sessionId}`);

    if (session?.userId) {
      await client.sRem(`${USER_SESSIONS_PREFIX}${session.userId}`, sessionId);
    }
  },

  // ── Añadir token a la blacklist ──────────────────────
  async blacklist(jti, ttlSeconds = DEFAULT_TTL) {
    const client = await getClient();
    await client.setEx(`${BLACKLIST_PREFIX}${jti}`, ttlSeconds, '1');
  },

  // ── Verificar si un token está en la blacklist ───────
  async isBlacklisted(jti) {
    const client = await getClient();
    return !!(await client.get(`${BLACKLIST_PREFIX}${jti}`));
  },

  // ── Terminar todas las sesiones de un usuario ────────
  async destroyAllForUser(userId) {
    const client = await getClient();
    const userKey = `${USER_SESSIONS_PREFIX}${userId}`;
    const sessionIds = await client.sMembers(userKey);

    if (sessionIds.length) {
      const keys = sessionIds.map(id => `${SESSION_PREFIX}${id}`);
      await client.del([...keys, userKey]);
    }
    return sessionIds.length;
  },

  // ── Listar sesiones activas de un usuario ────────────
  async listForUser(userId) {
    const client = await getClient();
    const userKey = `${USER_SESSIONS_PREFIX}${userId}`;
    const sessionIds = await client.sMembers(userKey);

    const sessions = await Promise.all(
      sessionIds.map(async (id) => {
        const data = await this.get(id);
        return data ? { sessionId: id, ...data } : null;
      })
    );

    return sessions.filter(Boolean);
  },

  // ── Cache genérico ───────────────────────────────────
  async cacheSet(key, value, ttlSeconds = 60) {
    const client = await getClient();
    await client.setEx(`cache:${key}`, ttlSeconds, JSON.stringify(value));
  },

  async cacheGet(key) {
    const client = await getClient();
    const raw = await client.get(`cache:${key}`);
    return raw ? JSON.parse(raw) : null;
  },

  async cacheDel(key) {
    const client = await getClient();
    await client.del(`cache:${key}`);
  },

  // ── Rate limit helpers ───────────────────────────────
  async incrementAttempts(identifier, windowSeconds = 900) {
    const client = await getClient();
    const key = `attempts:${identifier}`;
    const count = await client.incr(key);
    if (count === 1) await client.expire(key, windowSeconds);
    return count;
  },

  async getAttempts(identifier) {
    const client = await getClient();
    return parseInt(await client.get(`attempts:${identifier}`)) || 0;
  },

  async clearAttempts(identifier) {
    const client = await getClient();
    await client.del(`attempts:${identifier}`);
  },
};

module.exports = SessionService;
