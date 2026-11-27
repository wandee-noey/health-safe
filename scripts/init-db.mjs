import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split("\n");
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

async function main() {
  loadEnvLocal();

  const host = process.env.DB_HOST || "127.0.0.1";
  const port = Number(process.env.DB_PORT || 3307);
  const user = process.env.DB_USER || "root";
  const password = process.env.DB_PASSWORD || "";
  const dbName = process.env.DB_NAME || "health_safe";
  const sslEnv = (process.env.DB_SSL || "").toLowerCase();
  const useSsl =
    sslEnv === "false" || sslEnv === "0"
      ? false
      : sslEnv === "true" ||
        sslEnv === "1" ||
        host.endsWith(".tidbcloud.com") ||
        port === 4000;

  console.log(`Connecting to MySQL/TiDB at ${host}:${port} (ssl=${useSsl}) as ${user}...`);
  const conn = await mysql.createConnection({
    host,
    port,
    user,
    password,
    multipleStatements: true,
    ssl: useSsl ? { minVersion: "TLSv1.2", rejectUnauthorized: true } : undefined,
  });

  const schemaSql = fs.readFileSync(
    path.join(process.cwd(), "database", "schema.sql"),
    "utf8"
  );
  await conn.query(schemaSql);
  await conn.changeUser({ database: dbName });

  // Seed default Admin account (admin / 1234) if not present
  const [existingAdmin] = await conn.execute(
    "SELECT id FROM users WHERE username = 'admin' LIMIT 1"
  );
  if (existingAdmin.length === 0) {
    console.log("Creating default backoffice admin account (admin / 1234)...");
    await conn.execute(
      `INSERT INTO users (line_user_id, username, password_hash, display_name, role, is_onboarded, is_active)
       VALUES (NULL, 'admin', ?, 'ผู้ดูแลระบบ Health Safe', 'admin', 1, 1)`,
      [hashPassword("1234")]
    );
  }

  console.log(`Database '${dbName}' initialized successfully on ${host}:${port}!`);
  await conn.end();
}

main().catch((err) => {
  console.error("Failed to initialize database:", err);
  process.exit(1);
});
