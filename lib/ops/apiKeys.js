import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const API_SCOPES = [
  "tms:read",
  "tms:write",
  "accounting:read",
  "accounting:write",
  "webhooks:manage",
];

export function hashApiKey(raw) {
  return createHash("sha256").update(String(raw || ""), "utf8").digest("hex");
}

export function normalizeScopes(scopes) {
  const list = Array.isArray(scopes) ? scopes : String(scopes || "").split(/[,\s]+/);
  return [...new Set(list.map((item) => String(item).trim()).filter((item) => API_SCOPES.includes(item)))];
}

export function generateApiKey({ name = "API key", scopes = API_SCOPES, companyId = "demo" } = {}) {
  const secret = randomBytes(24).toString("hex");
  const raw = `hs_live_${secret}`;
  const prefix = raw.slice(0, 16);
  const record = {
    id: `key-${randomBytes(6).toString("hex")}`,
    companyId,
    name: String(name || "API key").slice(0, 80),
    prefix,
    hash: hashApiKey(raw),
    scopes: normalizeScopes(scopes).length ? normalizeScopes(scopes) : [...API_SCOPES],
    createdAt: new Date().toISOString(),
    revokedAt: "",
    lastUsedAt: "",
  };
  return { raw, record, public: publicApiKey(record) };
}

export function publicApiKey(record = {}) {
  return {
    id: record.id,
    name: record.name,
    prefix: record.prefix,
    scopes: record.scopes || [],
    createdAt: record.createdAt,
    revokedAt: record.revokedAt || "",
    lastUsedAt: record.lastUsedAt || "",
    active: !record.revokedAt,
  };
}

export function extractApiKey(req) {
  const header = req?.headers?.authorization || req?.headers?.Authorization || "";
  if (typeof header === "string" && /^Bearer\s+\S+/i.test(header)) {
    return header.replace(/^Bearer\s+/i, "").trim();
  }
  const alt = req?.headers?.["x-haulsmart-key"] || req?.headers?.["x-api-key"];
  return typeof alt === "string" ? alt.trim() : "";
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a || ""), "utf8");
  const right = Buffer.from(String(b || ""), "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function verifyApiKey(raw, records = []) {
  const hash = hashApiKey(raw);
  const match = (records || []).find((row) => !row.revokedAt && safeEqual(row.hash, hash));
  return match || null;
}

export function keyHasScope(record, scope) {
  if (!record || record.revokedAt) return false;
  return (record.scopes || []).includes(scope);
}

export function revokeApiKey(records = [], id) {
  return (records || []).map((row) => (row.id === id ? { ...row, revokedAt: new Date().toISOString() } : row));
}
