import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = process.env.SQLITE_PATH || path.resolve(__dirname, '../../campus_shield.db');

// Ensure parent directory exists
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

let sqliteDb = null;
let pgPool = null;
const isPostgres =
  process.env.DB_TYPE === 'postgres' ||
  (process.env.DB_TYPE !== 'sqlite' && Boolean(process.env.DATABASE_URL));

if (isPostgres) {
  // Dynamic import if Postgres is requested
  const { default: pg } = await import('pg');
  pgPool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  });
  console.log('[Database] Connected to PostgreSQL cluster.');
} else {
  // Use native zero-dependency node:sqlite
  sqliteDb = new DatabaseSync(DB_PATH);
  console.log(`[Database] Connected to SQLite database at: ${DB_PATH}`);
}

/**
 * Initialize Tables
 */
export async function initDatabase() {
  if (isPostgres) {
    const schemaPath = path.resolve(__dirname, './schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await pgPool.query(schemaSql);
    await pgPool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS college_id VARCHAR(80);
      UPDATE users
      SET college_id = badge_number
      WHERE (college_id IS NULL OR college_id = '')
        AND badge_number IS NOT NULL
        AND badge_number <> '';
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_college_id_role
        ON users (LOWER(college_id), role)
        WHERE college_id IS NOT NULL AND college_id <> '';
    `);
    console.log('[Database] PostgreSQL schema and migrations verified successfully.');
    return;
  }

  // SQLite Schema initialization
  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      college_id TEXT,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'faculty', 'security', 'admin')),
      phone TEXT,
      badge_number TEXT,
      department TEXT,
      zone TEXT DEFAULT 'Central Campus',
      fcm_token TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      location_name TEXT NOT NULL,
      building TEXT NOT NULL,
      floor TEXT NOT NULL,
      zone TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      status TEXT DEFAULT 'OPERATIONAL' CHECK (status IN ('OPERATIONAL', 'MAINTENANCE', 'OFFLINE', 'TRIGGERED')),
      battery_level INTEGER DEFAULT 100,
      signal_strength INTEGER DEFAULT -65,
      ip_address TEXT DEFAULT '192.168.1.100',
      mac_address TEXT,
      firmware_version TEXT DEFAULT 'v2.4.1-esp32',
      api_key TEXT,
      buzzer_active INTEGER DEFAULT 0,
      camera_active INTEGER DEFAULT 0,
      last_heartbeat TEXT DEFAULT (datetime('now')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      device_id TEXT,
      reported_by_user_id INTEGER,
      incident_type TEXT NOT NULL DEFAULT 'PANIC_BUTTON',
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ACKNOWLEDGED', 'RESPONDING', 'RESOLVED', 'FALSE_ALARM')),
      severity TEXT DEFAULT 'CRITICAL' CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
      location_name TEXT NOT NULL,
      building TEXT NOT NULL,
      floor TEXT NOT NULL,
      zone TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      is_simulated INTEGER DEFAULT 0,
      description TEXT,
      buzzer_sounded INTEGER DEFAULT 1,
      camera_recorded INTEGER DEFAULT 1,
      activated_at TEXT DEFAULT (datetime('now')),
      acknowledged_at TEXT,
      acknowledged_by INTEGER,
      responding_at TEXT,
      resolved_at TEXT,
      resolved_by INTEGER,
      resolution_notes TEXT,
      response_time_seconds INTEGER,
      FOREIGN KEY(device_id) REFERENCES devices(id),
      FOREIGN KEY(reported_by_user_id) REFERENCES users(id),
      FOREIGN KEY(acknowledged_by) REFERENCES users(id),
      FOREIGN KEY(resolved_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS incident_acknowledgements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_id TEXT NOT NULL,
      user_id INTEGER,
      user_role TEXT NOT NULL,
      user_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACKNOWLEDGED',
      note TEXT,
      timestamp TEXT DEFAULT (datetime('now')),
      FOREIGN KEY(incident_id) REFERENCES incidents(id)
    );

    CREATE TABLE IF NOT EXISTS recordings (
      id TEXT PRIMARY KEY,
      incident_id TEXT,
      device_id TEXT,
      media_type TEXT NOT NULL DEFAULT 'video/mp4',
      file_path TEXT NOT NULL,
      file_size_bytes INTEGER DEFAULT 0,
      duration_seconds INTEGER DEFAULT 0,
      encryption_status TEXT DEFAULT 'ENCRYPTED_AES256',
      retention_days INTEGER DEFAULT 30,
      expires_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY(incident_id) REFERENCES incidents(id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_name TEXT,
      user_role TEXT,
      action TEXT NOT NULL,
      target_id TEXT,
      details TEXT,
      ip_address TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campus_contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      phone TEXT NOT NULL,
      alternate_phone TEXT,
      email TEXT,
      location TEXT,
      available_hours TEXT DEFAULT '24/7'
    );

    CREATE TABLE IF NOT EXISTS campus_guidelines (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      instructions TEXT NOT NULL,
      dos TEXT,
      donts TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_devices_status ON devices(status);
    CREATE INDEX IF NOT EXISTS idx_devices_zone ON devices(zone);
    CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
    CREATE INDEX IF NOT EXISTS idx_incidents_activated_at ON incidents(activated_at);

    CREATE TABLE IF NOT EXISTS app_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      endpoint TEXT UNIQUE NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_id INTEGER,
      user_role TEXT,
      portal_mode TEXT DEFAULT 'all',
      device_label TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY(user_id) REFERENCES users(id)
    );
  `);

  // Safe migration for existing SQLite databases missing college_id
  const userColumns = sqliteDb.prepare('PRAGMA table_info(users)').all();
  if (!userColumns.some(col => col.name === 'college_id')) {
    sqliteDb.exec('ALTER TABLE users ADD COLUMN college_id TEXT;');
    console.log('[Database] Migrated users table: added college_id column.');
  }

  sqliteDb.exec(`
    UPDATE users
    SET college_id = badge_number
    WHERE (college_id IS NULL OR college_id = '')
      AND badge_number IS NOT NULL
      AND badge_number != '';

    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_college_id_role
      ON users(LOWER(college_id), role)
      WHERE college_id IS NOT NULL AND college_id != '';
  `);

  console.log('[Database] Tables and indexes verified successfully.');
}

function normalizeSqliteParams(params) {
  return params.map(p => (typeof p === 'boolean' ? (p ? 1 : 0) : p));
}

function toPgSql(sql) {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

// Database helper operations
export const db = {
  all: (sql, params = []) => {
    if (isPostgres) {
      return pgPool.query(toPgSql(sql), params).then(res => res.rows);
    }
    const stmt = sqliteDb.prepare(sql);
    return stmt.all(...normalizeSqliteParams(params));
  },

  get: (sql, params = []) => {
    if (isPostgres) {
      return pgPool.query(toPgSql(sql), params).then(res => res.rows[0] || null);
    }
    const stmt = sqliteDb.prepare(sql);
    return stmt.get(...normalizeSqliteParams(params)) || null;
  },

  run: (sql, params = []) => {
    if (isPostgres) {
      let pgSql = toPgSql(sql);
      if (/^\s*INSERT\s+INTO\s+(users|incident_acknowledgements|audit_logs|campus_contacts|push_subscriptions)\b/i.test(pgSql) && !/\bRETURNING\b/i.test(pgSql)) {
        pgSql = `${pgSql.trim().replace(/;$/, '')} RETURNING id`;
      }
      return pgPool.query(pgSql, params).then(res => ({
        changes: res.rowCount,
        lastInsertRowid: res.rows[0]?.id
      }));
    }
    const stmt = sqliteDb.prepare(sql);
    const result = stmt.run(...normalizeSqliteParams(params));
    return {
      changes: result.changes,
      lastInsertRowid: Number(result.lastInsertRowid)
    };
  },

  exec: (sql) => {
    if (isPostgres) {
      return pgPool.query(sql);
    }
    return sqliteDb.exec(sql);
  }
};
