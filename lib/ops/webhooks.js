import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const WEBHOOK_EVENTS = [
  "load.accepted",
  "load.assigned",
  "load.milestone",
  "load.epod_completed",
  "invoice.ready",
];

export function generateWebhookSecret() {
  return `whsec_${randomBytes(18).toString("hex")}`;
}

export function signWebhookPayload(secret, payload, timestamp = new Date().toISOString()) {
  const body = typeof payload === "string" ? payload : JSON.stringify(payload);
  const signed = `${timestamp}.${body}`;
  const digest = createHmac("sha256", String(secret || "")).update(signed, "utf8").digest("hex");
  return {
    timestamp,
    body,
    signature: `sha256=${digest}`,
    headers: {
      "Content-Type": "application/json",
      "X-HaulSmart-Timestamp": timestamp,
      "X-HaulSmart-Signature": `sha256=${digest}`,
    },
  };
}

export function verifyWebhookSignature(secret, payload, timestamp, signature) {
  const expected = signWebhookPayload(secret, payload, timestamp).signature;
  const left = Buffer.from(String(signature || ""), "utf8");
  const right = Buffer.from(expected, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function normalizeWebhookEndpoint(input = {}) {
  const events = Array.isArray(input.events) ? input.events.filter((event) => WEBHOOK_EVENTS.includes(event)) : [...WEBHOOK_EVENTS];
  return {
    id: input.id || `wh-${randomBytes(5).toString("hex")}`,
    url: String(input.url || "").trim(),
    description: String(input.description || "").slice(0, 160),
    events: events.length ? events : [...WEBHOOK_EVENTS],
    secret: input.secret || generateWebhookSecret(),
    active: input.active !== false,
    connector: input.connector || "generic",
    createdAt: input.createdAt || new Date().toISOString(),
  };
}

export function validateWebhookEndpoint(input = {}) {
  const endpoint = normalizeWebhookEndpoint(input);
  const errors = [];
  try {
    const url = new URL(endpoint.url);
    if (!["https:", "http:"].includes(url.protocol)) errors.push("Webhook URL must be http or https.");
  } catch {
    errors.push("Enter a valid webhook URL.");
  }
  return { ok: errors.length === 0, errors, endpoint };
}

export function buildWebhookEvent(type, data = {}, companyId = "demo") {
  return {
    id: `evt-${randomBytes(6).toString("hex")}`,
    type,
    companyId,
    createdAt: new Date().toISOString(),
    data,
  };
}

export async function deliverWebhook(endpoint, event, fetcher = fetch) {
  const signed = signWebhookPayload(endpoint.secret, event);
  const started = Date.now();
  try {
    const response = await fetcher(endpoint.url, {
      method: "POST",
      headers: signed.headers,
      body: signed.body,
      signal: AbortSignal.timeout(8000),
    });
    return {
      id: `del-${randomBytes(5).toString("hex")}`,
      endpointId: endpoint.id,
      eventId: event.id,
      eventType: event.type,
      url: endpoint.url,
      status: response.status,
      ok: response.ok,
      durationMs: Date.now() - started,
      at: new Date().toISOString(),
      signature: signed.signature,
    };
  } catch (error) {
    return {
      id: `del-${randomBytes(5).toString("hex")}`,
      endpointId: endpoint.id,
      eventId: event.id,
      eventType: event.type,
      url: endpoint.url,
      status: 0,
      ok: false,
      error: error?.message || "Delivery failed",
      durationMs: Date.now() - started,
      at: new Date().toISOString(),
      signature: signed.signature,
    };
  }
}

export const TMS_WIZARD = {
  name: "TMS Wizard",
  url: "https://tmswizard.cloud",
  webhookPath: "/hooks/haulsmart",
  mapping: {
    loads: "GET/POST /api/v1/tms/loads",
    fleet: "GET /api/v1/tms/fleet",
    assignments: "POST /api/v1/tms/assignments",
    milestones: "POST /api/v1/tms/milestones",
    epod: "GET /api/v1/tms/epod",
    events: WEBHOOK_EVENTS,
  },
};

export const DEBBIE_ACCOUNTS = {
  name: "Debbie Accounts",
  url: "https://www.debbieaccounts.com",
  syncPath: "/api/v1/accounting/invoices/[id]/sync",
};
