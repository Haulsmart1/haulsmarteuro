import { createHmac, timingSafeEqual } from "node:crypto";

export const DEFAULT_WEBHOOK_NOTIFICATION_URL = "https://www.haulsmart-europe.com/api/webhooks/square";
export const SQUARE_API_VERSION = "2026-12-16";

export function readSquareConfig(env = process.env) {
  const accessToken = String(env.SQUARE_ACCESS_TOKEN || "").trim();
  const environment = String(env.SQUARE_ENVIRONMENT || "").trim().toLowerCase();
  const locationId = String(env.SQUARE_LOCATION_ID || "").trim();
  const webhookSignatureKey = String(env.SQUARE_WEBHOOK_SIGNATURE_KEY || "").trim();
  const notificationUrl = String(env.SQUARE_WEBHOOK_NOTIFICATION_URL || DEFAULT_WEBHOOK_NOTIFICATION_URL).trim();
  const environmentOk = environment === "production" || environment === "sandbox";
  const checkoutConfigured = Boolean(accessToken && environmentOk && locationId);
  const webhookConfigured = Boolean(webhookSignatureKey);
  return {
    accessToken,
    environment: environmentOk ? environment : "",
    locationId,
    webhookSignatureKey,
    notificationUrl,
    checkoutConfigured,
    webhookConfigured,
    billingConfigured: checkoutConfigured,
    apiBase: environment === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com",
  };
}

export function signSquareWebhook(notificationUrl, rawBody, signatureKey) {
  return createHmac("sha256", signatureKey).update(`${notificationUrl}${rawBody}`).digest("base64");
}

export function verifySquareWebhookSignature({
  rawBody,
  signatureHeader,
  signatureKey,
  notificationUrl,
}) {
  if (!signatureKey || !notificationUrl || rawBody == null || !signatureHeader) return false;
  const expected = signSquareWebhook(notificationUrl, String(rawBody), signatureKey);
  const actual = String(signatureHeader);
  const expectedBuf = Buffer.from(expected);
  const actualBuf = Buffer.from(actual);
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

export async function createSquarePaymentLink({
  config,
  idempotencyKey,
  name,
  amountMinor,
  currency = "GBP",
  paymentNote,
  redirectUrl,
  fetcher = fetch,
}) {
  if (!config?.checkoutConfigured) {
    throw Object.assign(new Error("Square checkout is not configured."), { code: "BILLING_NOT_CONFIGURED" });
  }
  const response = await fetcher(`${config.apiBase}/v2/online-checkout/payment-links`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json",
      "Square-Version": SQUARE_API_VERSION,
    },
    body: JSON.stringify({
      idempotency_key: String(idempotencyKey).slice(0, 192),
      description: name,
      quick_pay: {
        name,
        price_money: { amount: amountMinor, currency },
        location_id: config.locationId,
      },
      checkout_options: redirectUrl ? { redirect_url: redirectUrl } : undefined,
      payment_note: String(paymentNote || "").slice(0, 500),
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.payment_link?.url) {
    throw Object.assign(new Error(payload?.errors?.[0]?.detail || "Square checkout could not be created."), {
      code: "SQUARE_CHECKOUT_FAILED",
      status: response.status,
    });
  }
  return {
    id: payload.payment_link.id,
    url: payload.payment_link.url,
    longUrl: payload.payment_link.long_url || payload.payment_link.url,
    orderId: payload.payment_link.order_id || null,
  };
}

export function parsePaymentNote(note) {
  const raw = String(note || "");
  const match = raw.match(/^HS\|([^|]+)\|([^|]+)\|([^|]+)$/);
  if (!match) return null;
  return { accountId: match[1], kind: match[2], referenceId: match[3] };
}

export function buildPaymentNote({ accountId, kind, referenceId }) {
  return `HS|${accountId}|${kind}|${referenceId}`;
}

export function extractCompletedPayment(event) {
  const type = String(event?.type || "");
  const payment = event?.data?.object?.payment || event?.data?.object?.payment_updated?.payment || null;
  if (!payment) return null;
  const status = String(payment.status || "").toUpperCase();
  if (!["payment.created", "payment.updated"].includes(type) && event?.data?.type !== "payment") {
    if (!type.startsWith("payment.")) return null;
  }
  if (status !== "COMPLETED") return null;
  return {
    eventId: String(event.event_id || event.id || ""),
    paymentId: String(payment.id || ""),
    orderId: payment.order_id ? String(payment.order_id) : "",
    note: payment.note || payment.payment_note || "",
    amountMinor: Number(payment.amount_money?.amount || payment.total_money?.amount || 0),
    currency: payment.amount_money?.currency || payment.total_money?.currency || "GBP",
    status,
  };
}
