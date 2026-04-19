const router  = require("express").Router();
const { authMiddleware } = require("../middleware/auth");
const { getDB }   = require("../db");
const { getCache } = require("../cache");

// Todas las rutas bajo /api requieren JWT
router.use(authMiddleware);

// GET /api/users/me — perfil del usuario autenticado
router.get("/users/me", async (req, res) => {
  try {
    const cache = getCache();
    const key   = `user:${req.user.userId}`;

    // Intenta devolver desde caché
    const cached = await cache.get(key);
    if (cached) {
      return res.json(JSON.parse(cached));
    }

    const db     = getDB();
    const result = await db.query(
      "SELECT id, email, name, created_at FROM users WHERE id = $1",
      [req.user.userId]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    const user = result.rows[0];
    await cache.set(key, JSON.stringify(user), { EX: 300 }); // caché 5 min

    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al obtener perfil" });
  }
});

// GET /api/items — lista de items del usuario
router.get("/items", async (req, res) => {
  try {
    const db     = getDB();
    const result = await db.query(
      "SELECT * FROM items WHERE user_id = $1 ORDER BY created_at DESC",
      [req.user.userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al obtener items" });
  }
});

// POST /api/items — crear un item
router.post("/items", async (req, res) => {
  try {
    const { title, description } = req.body;

    if (!title) {
      return res.status(400).json({ error: "El título es obligatorio" });
    }

    const db     = getDB();
    const result = await db.query(
      "INSERT INTO items (user_id, title, description) VALUES ($1, $2, $3) RETURNING *",
      [req.user.userId, title, description]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al crear item" });
  }
});

// DELETE /api/items/:id
router.delete("/items/:id", async (req, res) => {
  try {
    const db = getDB();
    const result = await db.query(
      "DELETE FROM items WHERE id = $1 AND user_id = $2 RETURNING id",
      [req.params.id, req.user.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Item no encontrado" });
    }

    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al eliminar item" });
  }
});

module.exports = router;
