import pg from "pg";

const { Pool } = pg;

let pool = null;
let poolUrl = "";

export function databaseUrl(env = process.env) {
  return String(env.HAULSMART_DATABASE_URL || env.DATABASE_URL || "").trim();
}

export function isPersistentStore(env = process.env) {
  return Boolean(databaseUrl(env));
}

export function getPool(env = process.env) {
  const url = databaseUrl(env);
  if (!url) return null;
  if (pool && poolUrl === url) return pool;
  poolUrl = url;
  pool = new Pool({
    connectionString: url,
    max: 4,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    ssl: url.includes("localhost") || url.includes("127.0.0.1") ? false : { rejectUnauthorized: false },
  });
  return pool;
}

export async function query(text, params = [], env = process.env) {
  const active = getPool(env);
  if (!active) throw new Error("Persistent database is not configured.");
  return active.query(text, params);
}

export async function withClient(fn, env = process.env) {
  const active = getPool(env);
  if (!active) throw new Error("Persistent database is not configured.");
  const client = await active.connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}

export async function resetPool() {
  if (pool) {
    await pool.end().catch(() => {});
    pool = null;
    poolUrl = "";
  }
}
