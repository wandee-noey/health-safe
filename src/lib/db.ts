import mysql, { type Pool, type RowDataPacket, type ResultSetHeader } from "mysql2/promise";
import { getEnv } from "./env";
import { hashPassword } from "./password";

declare global {
  // eslint-disable-next-line no-var
  var __hsMysqlPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __hsPoolConfigKey: string | undefined;
  // eslint-disable-next-line no-var
  var __hsDbInitKey: string | undefined;
}

export function getDbConfig() {
  const host = getEnv("DB_HOST", "127.0.0.1");
  const port = Number(getEnv("DB_PORT", "3307"));
  const sslEnv = getEnv("DB_SSL", "").toLowerCase();
  const ssl =
    sslEnv === "false" || sslEnv === "0"
      ? false
      : sslEnv === "true" ||
        sslEnv === "1" ||
        host.endsWith(".tidbcloud.com") ||
        port === 4000;

  return {
    host,
    port,
    user: getEnv("DB_USER", "root"),
    password: getEnv("DB_PASSWORD", ""),
    database: getEnv("DB_NAME", "health_safe"),
    ssl,
  };
}

function getSslOptions(useSsl: boolean) {
  return useSsl ? { minVersion: "TLSv1.2" as const, rejectUnauthorized: true } : undefined;
}

function makeConfigKey(cfg: ReturnType<typeof getDbConfig>): string {
  return `${cfg.host}:${cfg.port}:${cfg.user}:${cfg.password}:${cfg.database}:${cfg.ssl ? "tls" : "plain"}`;
}

export async function resetDbPool(): Promise<void> {
  if (globalThis.__hsMysqlPool) {
    try {
      await globalThis.__hsMysqlPool.end();
    } catch {
      // ignore
    }
  }
  globalThis.__hsMysqlPool = undefined;
  globalThis.__hsPoolConfigKey = undefined;
  globalThis.__hsDbInitKey = undefined;
}

export async function ensureDbReady(): Promise<void> {
  const cfg = getDbConfig();
  const key = makeConfigKey(cfg);
  if (globalThis.__hsDbInitKey === key) {
    return;
  }

  const bootstrapConn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    ssl: getSslOptions(cfg.ssl),
  });

  try {
    try {
      await bootstrapConn.query(
        `CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } catch {
      // Managed cloud databases may pre-create the schema and restrict CREATE DATABASE
    }
    await bootstrapConn.changeUser({ database: cfg.database });
    await bootstrapConn.query("SET time_zone = '+07:00'");

    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        line_user_id VARCHAR(64) NULL,
        username VARCHAR(64) NULL,
        password_hash VARCHAR(255) NULL,
        display_name VARCHAR(120) NOT NULL,
        picture_url VARCHAR(512) NULL,
        phone VARCHAR(32) NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'elderly',
        is_onboarded TINYINT(1) NOT NULL DEFAULT 0,
        family_code VARCHAR(12) NULL,
        blood_type VARCHAR(8) NULL,
        chronic_note VARCHAR(255) NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_users_line_user_id (line_user_id),
        UNIQUE KEY uq_users_username (username),
        UNIQUE KEY uq_users_family_code (family_code),
        KEY idx_users_role_active (role, is_active)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS caregiver_links (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        elderly_id BIGINT UNSIGNED NOT NULL,
        caregiver_id BIGINT UNSIGNED NOT NULL,
        relationship VARCHAR(64) NOT NULL DEFAULT 'ลูกหลาน/ญาติ',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_elderly_caregiver (elderly_id, caregiver_id),
        KEY idx_caregiver_lookup (caregiver_id, elderly_id),
        CONSTRAINT fk_links_elderly FOREIGN KEY (elderly_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT fk_links_caregiver FOREIGN KEY (caregiver_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS health_logs (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        elderly_id BIGINT UNSIGNED NOT NULL,
        status VARCHAR(20) NOT NULL,
        symptoms VARCHAR(255) NULL,
        systolic INT NULL,
        diastolic INT NULL,
        note VARCHAR(500) NULL,
        source VARCHAR(20) NOT NULL DEFAULT 'web',
        line_notified TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_health_elderly_created (elderly_id, created_at),
        KEY idx_health_created (created_at),
        CONSTRAINT fk_health_elderly FOREIGN KEY (elderly_id) REFERENCES users (id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS sos_alerts (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        elderly_id BIGINT UNSIGNED NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pending',
        latitude DECIMAL(10, 7) NULL,
        longitude DECIMAL(10, 7) NULL,
        message VARCHAR(500) NULL,
        source VARCHAR(20) NOT NULL DEFAULT 'web',
        acknowledged_by BIGINT UNSIGNED NULL,
        acknowledged_at DATETIME NULL,
        resolved_at DATETIME NULL,
        line_notified TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_sos_status_created (status, created_at),
        KEY idx_sos_elderly_created (elderly_id, created_at),
        KEY idx_sos_ack_by (acknowledged_by),
        CONSTRAINT fk_sos_elderly FOREIGN KEY (elderly_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT fk_sos_ack_user FOREIGN KEY (acknowledged_by) REFERENCES users (id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Ensure default backoffice admin account exists (admin / 1234) on fresh DB (e.g. TiDB Cloud)
    const [existingAdmin] = await bootstrapConn.query<RowDataPacket[]>(
      "SELECT id FROM users WHERE role = 'admin' AND username IS NOT NULL LIMIT 1"
    );
    if (existingAdmin.length === 0) {
      await bootstrapConn.execute<ResultSetHeader>(
        `INSERT INTO users (line_user_id, username, password_hash, display_name, phone, role, is_onboarded, is_active)
         VALUES (NULL, 'admin', ?, 'ผู้ดูแลระบบ Health Safe', '02-999-8888', 'admin', 1, 1)`,
        [hashPassword("1234")]
      );
    }

    const [demoRows] = await bootstrapConn.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM users WHERE line_user_id LIKE 'demo_%'"
    );
    if (Number(demoRows[0]?.cnt ?? 0) === 0) {
      const [e1] = await bootstrapConn.execute<ResultSetHeader>(
        `INSERT INTO users (line_user_id, display_name, phone, role, is_onboarded, family_code, blood_type, chronic_note)
         VALUES ('demo_elderly_01', 'คุณยายสมศรี ใจดี', '081-234-5678', 'elderly', 1, '849201', 'O', 'ความดันโลหิตสูง (ทานยาหลังอาหารเช้า)')`
      );
      const [e2] = await bootstrapConn.execute<ResultSetHeader>(
        `INSERT INTO users (line_user_id, display_name, phone, role, is_onboarded, family_code, blood_type, chronic_note)
         VALUES ('demo_elderly_02', 'คุณตาวิชัย สุขเกษม', '089-876-5432', 'elderly', 1, '512940', 'A', 'เบาหวานชนิดที่ 2, ข้อเข่าเสื่อม')`
      );
      const [cg] = await bootstrapConn.execute<ResultSetHeader>(
        `INSERT INTO users (line_user_id, display_name, phone, role, is_onboarded)
         VALUES ('demo_caregiver_01', 'พิมพ์ชนก ใจดี (หลานสาว)', '086-555-1920', 'caregiver', 1)`
      );

      await bootstrapConn.execute(
        `INSERT INTO caregiver_links (elderly_id, caregiver_id, relationship)
         VALUES (?, ?, 'หลานสาว'), (?, ?, 'หลานสาว')`,
        [e1.insertId, cg.insertId, e2.insertId, cg.insertId]
      );

      await bootstrapConn.execute(
        `INSERT INTO health_logs (elderly_id, status, symptoms, systolic, diastolic, note, source, line_notified, created_at)
         VALUES
         (?, 'good', NULL, 124, 78, 'นอนหลับดี ทานอาหารเช้าและยาครบแล้ว', 'web', 1, DATE_SUB(NOW(), INTERVAL 1 DAY)),
         (?, 'unwell', 'เวียนศีรษะ, อ่อนเพลีย', 142, 88, 'ตื่นเช้าแล้วมึนหัวเล็กน้อย พักนั่งดื่มน้ำแล้ว', 'liff', 1, DATE_SUB(NOW(), INTERVAL 2 HOUR))`,
        [e1.insertId, e2.insertId]
      );

      await bootstrapConn.execute(
        `INSERT INTO sos_alerts (elderly_id, status, latitude, longitude, message, source, acknowledged_by, acknowledged_at, line_notified, created_at)
         VALUES (?, 'acknowledged', 13.9648900, 100.5872100, 'หน้ามืดในห้องนั่งเล่น ต้องการให้คนมาช่วยดู', 'web', ?, DATE_SUB(NOW(), INTERVAL 45 MINUTE), 1, DATE_SUB(NOW(), INTERVAL 50 MINUTE))`,
        [e2.insertId, cg.insertId]
      );
    }

    globalThis.__hsDbInitKey = key;
  } finally {
    await bootstrapConn.end();
  }
}

export async function getPool(): Promise<Pool> {
  const cfg = getDbConfig();
  const key = makeConfigKey(cfg);

  if (globalThis.__hsMysqlPool && globalThis.__hsPoolConfigKey !== key) {
    await resetDbPool();
  }

  if (!globalThis.__hsMysqlPool) {
    const pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      ssl: getSslOptions(cfg.ssl),
      waitForConnections: true,
      connectionLimit: Number(getEnv("DB_CONNECTION_LIMIT", "5")),
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 30000,
      timezone: "+07:00",
      dateStrings: true,
    });
    pool.on("connection", (conn) => {
      conn.query("SET time_zone = '+07:00'");
    });
    globalThis.__hsMysqlPool = pool;
    globalThis.__hsPoolConfigKey = key;
  }

  if (globalThis.__hsDbInitKey !== key) {
    try {
      await globalThis.__hsMysqlPool.query("SELECT 1 FROM users LIMIT 1");
      globalThis.__hsDbInitKey = key;
    } catch {
      await ensureDbReady();
    }
  }

  return globalThis.__hsMysqlPool;
}

export async function checkDbHealth(): Promise<{
  connected: boolean;
  host: string;
  port: number;
  user: string;
  database: string;
  error?: string;
}> {
  const cfg = getDbConfig();
  try {
    const pool = await getPool();
    await pool.query("SELECT 1");
    return {
      connected: true,
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      database: cfg.database,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      connected: false,
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      database: cfg.database,
      error: msg,
    };
  }
}

export async function generateUniqueFamilyCode(): Promise<string> {
  const pool = await getPool();
  for (let attempt = 0; attempt < 15; attempt++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const [rows] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE family_code = ? LIMIT 1",
      [code]
    );
    if (rows.length === 0) return code;
  }
  return String(Date.now()).slice(-6);
}
