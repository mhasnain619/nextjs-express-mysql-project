require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");

const app = express();
const PORT = process.env.PORT || 4000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:3000";

// CORS: only our own frontend may call this API from a browser.
app.use(cors({ origin: FRONTEND_ORIGIN }));
app.use(express.json({ limit: "100kb" }));

// MySQL connection pool. All queries below use ? placeholders
// (parameterized queries), so user input can never become SQL code.
const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "crud_user",
  password: process.env.DB_PASSWORD || "crud_password",
  database: process.env.DB_NAME || "test_crud",
  // Cloud MySQL providers (e.g. TiDB Cloud) require TLS: set DB_SSL=true.
  ssl:
    process.env.DB_SSL === "true"
      ? { minVersion: "TLSv1.2", rejectUnauthorized: true }
      : undefined,
  waitForConnections: true,
  connectionLimit: 10,
});

async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(200) NOT NULL,
      description TEXT NULL,
      status ENUM('pending','done') NOT NULL DEFAULT 'pending',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

// Make sure the table exists before handling requests. On a normal
// server this runs once at startup; on serverless (Vercel) it runs
// once per cold start.
let dbReady = null;
app.use(async (req, res, next) => {
  try {
    if (!dbReady) dbReady = initDatabase();
    await dbReady;
    next();
  } catch (err) {
    dbReady = null;
    next(err);
  }
});

// ---- validation helpers ----
function validateTask(body) {
  const errors = [];
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const status = body.status === undefined ? "pending" : body.status;

  if (!title) errors.push("title is required");
  if (title.length > 200) errors.push("title must be 200 characters or less");
  if (description.length > 2000)
    errors.push("description must be 2000 characters or less");
  if (!["pending", "done"].includes(status))
    errors.push("status must be 'pending' or 'done'");

  return { errors, data: { title, description: description || null, status } };
}

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid id" });
    return null;
  }
  return id;
}

// ---- routes ----
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (err) {
    res.status(503).json({ status: "error", database: "unavailable" });
  }
});

// Create
app.post("/api/tasks", async (req, res, next) => {
  try {
    const { errors, data } = validateTask(req.body || {});
    if (errors.length) return res.status(400).json({ errors });

    const [result] = await pool.execute(
      "INSERT INTO tasks (title, description, status) VALUES (?, ?, ?)",
      [data.title, data.description, data.status]
    );
    const [rows] = await pool.execute("SELECT * FROM tasks WHERE id = ?", [
      result.insertId,
    ]);
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// List
app.get("/api/tasks", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM tasks ORDER BY id DESC"
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// Get one
app.get("/api/tasks/:id", async (req, res, next) => {
  try {
    const id = parseId(req, res);
    if (id === null) return;
    const [rows] = await pool.execute("SELECT * FROM tasks WHERE id = ?", [
      id,
    ]);
    if (!rows.length) return res.status(404).json({ error: "Task not found" });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// Update
app.put("/api/tasks/:id", async (req, res, next) => {
  try {
    const id = parseId(req, res);
    if (id === null) return;
    const { errors, data } = validateTask(req.body || {});
    if (errors.length) return res.status(400).json({ errors });

    const [result] = await pool.execute(
      "UPDATE tasks SET title = ?, description = ?, status = ? WHERE id = ?",
      [data.title, data.description, data.status, id]
    );
    if (!result.affectedRows)
      return res.status(404).json({ error: "Task not found" });

    const [rows] = await pool.execute("SELECT * FROM tasks WHERE id = ?", [
      id,
    ]);
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// Delete
app.delete("/api/tasks/:id", async (req, res, next) => {
  try {
    const id = parseId(req, res);
    if (id === null) return;
    const [result] = await pool.execute("DELETE FROM tasks WHERE id = ?", [
      id,
    ]);
    if (!result.affectedRows)
      return res.status(404).json({ error: "Task not found" });
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

app.use((req, res) => res.status(404).json({ error: "Route not found" }));

// JSON error handler — never leak stack traces to the client.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  if (err.type === "entity.parse.failed")
    return res.status(400).json({ error: "Invalid JSON body" });
  res.status(500).json({ error: "Internal server error" });
});

// Run as a normal server locally / on a VPS, or export the app for
// serverless hosting (Vercel) where there is no long-running process.
if (require.main === module) {
  initDatabase()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Backend API running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error("Could not connect to MySQL / create table:", err.message);
      process.exit(1);
    });
}

module.exports = app;
