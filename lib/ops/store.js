import { seedWorkspace } from "../exchange/seed.js";
import { generateApiKey, publicApiKey, revokeApiKey, verifyApiKey, keyHasScope } from "./apiKeys.js";
import { buildInvoiceDraft, markInvoiceSynced } from "./invoices.js";
import { assignDriversToVehicle, assignJobResources, normalizeDriver, normalizeVehicle } from "./fleet.js";
import { completeEpod } from "./epod.js";
import { buildWebhookEvent, deliverWebhook, normalizeWebhookEndpoint } from "./webhooks.js";
import { transitionMilestone } from "../exchange/milestones.js";

const companies = new Map();

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function resetOpsMemory() {
  companies.clear();
}

function demoFleet(region = "uk-eu") {
  const seed = seedWorkspace(region);
  const vehicles = (seed.fleetVehicles || []).map((row) => normalizeVehicle(row));
  const drivers = (seed.drivers || []).map((row) => normalizeDriver(row));
  return { seed, vehicles, drivers };
}

export function getCompany(companyId = "demo", region = "uk-eu") {
  const id = String(companyId || "demo");
  if (!companies.has(id)) {
    const { seed, vehicles, drivers } = demoFleet(region);
    companies.set(id, {
      id,
      region,
      demo: true,
      vehicles,
      drivers,
      vehicleDriverLinks: clone(seed.vehicleDriverLinks || []),
      loads: clone(seed.loads || []),
      orders: clone(seed.orders || []),
      assignments: clone(seed.assignments || []),
      transports: clone(seed.transports || []),
      epods: [],
      invoices: [],
      apiKeys: [],
      webhooks: [],
      webhookLogs: [],
    });
  }
  return companies.get(id);
}

export function listPublicKeys(companyId = "demo") {
  return getCompany(companyId).apiKeys.map(publicApiKey);
}

export function createCompanyApiKey(companyId, input = {}) {
  const company = getCompany(companyId);
  const created = generateApiKey({ ...input, companyId: company.id });
  company.apiKeys.unshift(created.record);
  return created;
}

export function revokeCompanyApiKey(companyId, keyId) {
  const company = getCompany(companyId);
  company.apiKeys = revokeApiKey(company.apiKeys, keyId);
  return listPublicKeys(companyId);
}

export function authenticateCompanyKey(raw, scope) {
  if (!raw) return { ok: false, status: 401, error: "Valid HaulSmart API key required." };
  if (!companies.size) getCompany("demo");
  for (const company of companies.values()) {
    const match = verifyApiKey(raw, company.apiKeys);
    if (match) {
      match.lastUsedAt = new Date().toISOString();
      if (scope && !keyHasScope(match, scope)) {
        return { ok: false, status: 403, error: `API key is missing scope ${scope}.`, company, key: match };
      }
      return { ok: true, company, key: match };
    }
  }
  return { ok: false, status: 401, error: "Valid HaulSmart API key required." };
}

export function upsertVehicle(companyId, input) {
  const company = getCompany(companyId);
  const vehicle = normalizeVehicle({ ...input, region: input.region || company.region });
  const index = company.vehicles.findIndex((row) => row.id === vehicle.id);
  if (index >= 0) company.vehicles[index] = { ...company.vehicles[index], ...vehicle };
  else company.vehicles.unshift(vehicle);
  return vehicle;
}

export function upsertDriver(companyId, input) {
  const company = getCompany(companyId);
  const driver = normalizeDriver({ ...input, region: input.region || company.region });
  const index = company.drivers.findIndex((row) => row.id === driver.id);
  if (index >= 0) company.drivers[index] = { ...company.drivers[index], ...driver };
  else company.drivers.unshift(driver);
  return driver;
}

export function setVehicleDrivers(companyId, input) {
  const company = getCompany(companyId);
  const result = assignDriversToVehicle(company.vehicleDriverLinks, input);
  if (result.ok) company.vehicleDriverLinks = result.links;
  return result;
}

export function pushLoad(companyId, load) {
  const company = getCompany(companyId);
  const record = { ...load, id: load.id || `L-${Date.now().toString(36)}`, region: load.region || company.region, status: load.status || "open" };
  company.loads = [record, ...company.loads.filter((row) => row.id !== record.id)];
  return record;
}

export function assignCompanyJob(companyId, input) {
  const company = getCompany(companyId);
  const result = assignJobResources({ ...company, fleetVehicles: company.vehicles }, input);
  if (!result.ok) return result;
  Object.assign(company, result.state);
  return result;
}

export function advanceCompanyMilestone(companyId, input) {
  const company = getCompany(companyId);
  const assignment = company.assignments.find((row) => row.id === input.assignmentId || row.loadId === input.loadId || row.orderId === input.orderId);
  if (!assignment) return { ok: false, error: "Assignment not found." };
  const moved = transitionMilestone(assignment.status, input.status);
  if (!moved.ok) return moved;
  assignment.status = moved.to;
  company.transports = company.transports.map((row) => (row.id === assignment.transportId ? { ...row, status: moved.to } : row));
  company.orders = company.orders.map((row) => (row.id === assignment.orderId ? { ...row, status: moved.to, milestones: [...new Set([...(row.milestones || []), moved.to])] } : row));
  return { ok: true, assignment, milestone: moved };
}

export function completeCompanyEpod(companyId, input) {
  const company = getCompany(companyId);
  const order = company.orders.find((row) => row.id === input.orderId || row.loadId === input.loadId) || {};
  const assignment = company.assignments.find((row) => row.orderId === order.id || row.loadId === input.loadId) || {};
  const result = completeEpod({ ...order, ...assignment, status: assignment.status || order.status }, input);
  if (!result.ok) return result;
  company.epods = [result.epod, ...company.epods.filter((row) => row.id !== result.epod.id)];
  company.orders = company.orders.map((row) => (row.id === result.job.id || row.loadId === result.epod.loadId ? { ...row, ...result.job, status: "delivered" } : row));
  company.assignments = company.assignments.map((row) => (row.orderId === result.epod.orderId || row.loadId === result.epod.loadId ? { ...row, status: "pod_completed" } : row));
  const load = company.loads.find((row) => row.id === result.epod.loadId) || {};
  const invoice = buildInvoiceDraft({ order: { ...order, ...result.job }, load, epod: result.epod, region: company.region });
  company.invoices = [invoice, ...company.invoices.filter((row) => row.id !== invoice.id)];
  return { ...result, invoice };
}

export function getCompanyInvoice(companyId, invoiceId) {
  return getCompany(companyId).invoices.find((row) => row.id === invoiceId) || null;
}

export function syncCompanyInvoice(companyId, invoiceId, target) {
  const company = getCompany(companyId);
  const current = company.invoices.find((row) => row.id === invoiceId);
  if (!current) return null;
  const synced = markInvoiceSynced(current, target);
  company.invoices = company.invoices.map((row) => (row.id === invoiceId ? synced : row));
  return synced;
}

export function addWebhook(companyId, input) {
  const company = getCompany(companyId);
  const endpoint = normalizeWebhookEndpoint(input);
  company.webhooks.unshift(endpoint);
  return endpoint;
}

export function removeWebhook(companyId, webhookId) {
  const company = getCompany(companyId);
  company.webhooks = company.webhooks.filter((row) => row.id !== webhookId);
  return company.webhooks;
}

export async function emitCompanyEvent(companyId, type, data, fetcher) {
  const company = getCompany(companyId);
  const event = buildWebhookEvent(type, data, company.id);
  const targets = company.webhooks.filter((row) => row.active && row.events.includes(type));
  const deliveries = [];
  for (const endpoint of targets) {
    const delivery = endpoint.url.includes("example.test") || endpoint.url.includes("localhost")
      ? {
        id: `del-local-${Date.now()}`,
        endpointId: endpoint.id,
        eventId: event.id,
        eventType: event.type,
        url: endpoint.url,
        status: 200,
        ok: true,
        durationMs: 1,
        at: new Date().toISOString(),
        demo: true,
      }
      : await deliverWebhook(endpoint, event, fetcher);
    deliveries.push(delivery);
    company.webhookLogs.unshift(delivery);
  }
  company.webhookLogs = company.webhookLogs.slice(0, 200);
  return { event, deliveries };
}

export function publicCompanySnapshot(companyId = "demo") {
  const company = getCompany(companyId);
  return {
    demo: true,
    vehicles: company.vehicles,
    drivers: company.drivers,
    vehicleDriverLinks: company.vehicleDriverLinks,
    loads: company.loads,
    orders: company.orders,
    assignments: company.assignments,
    epods: company.epods.map((row) => ({ ...row, signatureDataUrl: row.signatureDataUrl ? "[stored]" : "" })),
    invoices: company.invoices,
    webhooks: company.webhooks.map((row) => ({ ...row, secret: row.secret ? `${row.secret.slice(0, 10)}…` : "" })),
    webhookLogs: company.webhookLogs,
    apiKeys: listPublicKeys(companyId),
  };
}
