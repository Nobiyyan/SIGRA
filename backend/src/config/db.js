import mysql from 'mysql2/promise';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import 'dotenv/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sqlitePath = path.resolve(
  __dirname,
  '../..',
  process.env.DB_SQLITE_PATH || '../database/sigra_3nf_sqlite.db'
);

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'sigra_db',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
});

let activeDriver = null;
let sqliteDb = null;

async function ensureDriver() {
  if (activeDriver) return activeDriver;
  try {
    await pool.query('SELECT 1 AS ok');
    activeDriver = 'mysql';
    console.log(`[SIGRA DB] Terhubung ke MySQL (${process.env.DB_NAME || 'sigra_db'})`);
    return activeDriver;
  } catch {
    sqliteDb = new DatabaseSync(sqlitePath);
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
    activeDriver = 'sqlite';
    console.log(`[SIGRA DB] MySQL tidak aktif — fallback ke SQLite 3NF (${sqlitePath})`);
    return activeDriver;
  }
}

export async function getDriver() {
  return ensureDriver();
}

export async function queryAll(sql, params = []) {
  const driver = await ensureDriver();
  if (driver === 'mysql') {
    const [rows] = await pool.execute(sql, params);
    return rows;
  }
  const stmt = sqliteDb.prepare(sql);
  return stmt.all(...params).map((r) => ({ ...r }));
}

export async function queryOne(sql, params = []) {
  const rows = await queryAll(sql, params);
  return rows[0] || null;
}

export async function executeSql(sql, params = []) {
  const driver = await ensureDriver();
  if (driver === 'mysql') {
    const [res] = await pool.execute(sql, params);
    return res;
  }
  const stmt = sqliteDb.prepare(sql);
  return stmt.run(...params);
}
