import { extractApiKey } from "./apiKeys.js";
import { authenticateCompanyKey, getCompany } from "./store.js";
import { resolveBillingUser } from "../billing/identity.js";

export function json(res, status, body) {
  return res.status(status).json(body);
}

export function methodNotAllowed(res, allow) {
  res.setHeader("Allow", allow);
  return json(res, 405, { error: "Method not allowed" });
}

export async function resolveOpsCompany(req) {
  if (req?.opsCompanyId) return { id: String(req.opsCompanyId), demo: false };
  const user = await resolveBillingUser(req);
  if (user?.id) return { id: user.id, demo: false, user };
  return { id: "demo", demo: true };
}

export function requireApiScope(req, res, scope) {
  const raw = extractApiKey(req);
  const auth = authenticateCompanyKey(raw, scope);
  if (!auth.ok) {
    json(res, auth.status || 401, { error: auth.error, demo: true });
    return null;
  }
  return auth;
}

export function readBody(req) {
  return req.body && typeof req.body === "object" ? req.body : {};
}

export function companyFromAuth(auth) {
  return auth?.company || getCompany("demo");
}
