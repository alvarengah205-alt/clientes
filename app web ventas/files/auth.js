const router = require("express").Router();
const jwt    = require("jsonwebtoken");
const { getDB } = require("../db");

const JWT_SECRET  = process.env.JWT_SECRET || "cambia_esto";
const JWT_EXPIRES = "7d";

// POST /auth/register
router.post("/register", async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ error: "Faltan campos obligatorios" });
    }

    const db = getDB();
    const exists = await db.query("SELECT id FROM users WHERE email = $1", [email]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ error: "El email ya está registrado" });
    }

    const result = await db.query(
      "INSERT INTO users (email, password, name) VALUES ($1, $2, $3) RETURNING id, email, name",
      [email, password, name]   // ⚠️ en producción usa bcrypt para la contraseña
    );

    const user  = result.rows[0];
    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: JWT_EXPIRES });

    res.status(201).json({ token, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al registrar usuario" });
  }
});

// POST /auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email y contraseña requeridos" });
    }

    const db     = getDB();
    const result = await db.query("SELECT * FROM users WHERE email = $1", [email]);
    const user   = result.rows[0];

    if (!user || user.password !== password) {   // ⚠️ usa bcrypt.compare en producción
      return res.status(401).json({ error: "Credenciales inválidas" });
    }

    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: JWT_EXPIRES });

    res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al iniciar sesión" });
  }
});

module.exports = router;
