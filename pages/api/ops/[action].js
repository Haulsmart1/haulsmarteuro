import {
  addWebhook,
  createCompanyApiKey,
  emitCompanyEvent,
  getCompany,
  listPublicKeys,
  publicCompanySnapshot,
  removeWebhook,
  revokeCompanyApiKey,
  completeCompanyEpod,
  setVehicleDrivers,
  upsertDriver,
  upsertVehicle,
} from "../../../lib/ops/store.js";
import { validateDriver, validateVehicle } from "../../../lib/ops/fleet.js";
import { validateWebhookEndpoint, TMS_WIZARD, DEBBIE_ACCOUNTS, signWebhookPayload, buildWebhookEvent } from "../../../lib/ops/webhooks.js";
import { json, methodNotAllowed, readBody, resolveOpsCompany } from "../../../lib/ops/http.js";

export const config = { api: { bodyParser: { sizeLimit: "8mb" } } };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST" && req.method !== "GET") return methodNotAllowed(res, "GET, POST");
  const action = String(req.query.action || "");
  const company = await resolveOpsCompany(req);
  const body = readBody(req);
  const workspace = getCompany(company.id);

  try {
    if (action === "snapshot") return json(res, 200, { ok: true, ...publicCompanySnapshot(company.id), companyId: company.id });
    if (action === "keys") return json(res, 200, { ok: true, keys: listPublicKeys(company.id), demo: true });
    if (action === "keys-create") {
      const created = createCompanyApiKey(company.id, body);
      return json(res, 200, { ok: true, key: created.public, raw: created.raw, shownOnce: true, demo: true });
    }
    if (action === "keys-revoke") {
      return json(res, 200, { ok: true, keys: revokeCompanyApiKey(company.id, body.id), demo: true });
    }
    if (action === "webhooks") {
      return json(res, 200, { ok: true, webhooks: publicCompanySnapshot(company.id).webhooks, logs: workspace.webhookLogs, demo: true });
    }
    if (action === "webhooks-create") {
      const check = validateWebhookEndpoint(body);
      if (!check.ok) return json(res, 422, { error: check.errors.join(" "), errors: check.errors });
      const endpoint = addWebhook(company.id, check.endpoint);
      return json(res, 200, { ok: true, webhook: { ...endpoint, secret: endpoint.secret }, shownOnce: true, demo: true });
    }
    if (action === "webhooks-delete") {
      return json(res, 200, { ok: true, webhooks: removeWebhook(company.id, body.id), demo: true });
    }
    if (action === "webhooks-test") {
      const endpoint = workspace.webhooks.find((row) => row.id === body.id) || workspace.webhooks[0];
      if (!endpoint) return json(res, 404, { error: "No webhook endpoint configured." });
      const event = buildWebhookEvent("load.milestone", { ping: true, message: "HaulSmart webhook test" }, company.id);
      const signed = signWebhookPayload(endpoint.secret, event);
      const emitted = await emitCompanyEvent(company.id, "load.milestone", event.data);
      return json(res, 200, { ok: true, event, signature: signed.signature, timestamp: signed.timestamp, deliveries: emitted.deliveries, demo: true });
    }
    if (action === "fleet-save-vehicle") {
      const check = validateVehicle(body);
      if (!check.ok) return json(res, 422, { error: check.errors.join(" "), errors: check.errors });
      return json(res, 200, { ok: true, vehicle: upsertVehicle(company.id, check.vehicle), demo: true });
    }
    if (action === "fleet-save-driver") {
      const check = validateDriver(body);
      if (!check.ok) return json(res, 422, { error: check.errors.join(" "), errors: check.errors });
      return json(res, 200, { ok: true, driver: upsertDriver(company.id, check.driver), demo: true });
    }
    if (action === "fleet-assign-drivers") {
      const result = setVehicleDrivers(company.id, body);
      if (!result.ok) return json(res, 422, { error: result.errors.join(" "), errors: result.errors });
      return json(res, 200, { ok: true, links: result.links, demo: true });
    }
    if (action === "epod-complete") {
      const result = completeCompanyEpod(company.id, body);
      if (!result.ok) return json(res, 422, { error: (result.errors || []).join(" "), errors: result.errors, demo: true });
      await emitCompanyEvent(company.id, "load.epod_completed", { epodId: result.epod.id, loadId: result.epod.loadId });
      if (result.invoice) await emitCompanyEvent(company.id, "invoice.ready", { invoiceId: result.invoice.id });
      return json(res, 200, { ok: true, epod: result.epod, invoice: result.invoice, demo: true });
    }
    if (action === "connectors") {
      return json(res, 200, { ok: true, tmsWizard: TMS_WIZARD, debbieAccounts: DEBBIE_ACCOUNTS, demo: true });
    }
    return json(res, 404, { error: "Unknown operations action" });
  } catch (error) {
    return json(res, 400, { error: error.message || "Operations request failed", demo: true });
  }
}
