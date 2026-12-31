import { randomUUID } from "node:crypto";
import { quoteCheckout, REGION_IDS } from "./pricing.js";
import {
  buildPaymentNote,
  createSquarePaymentLink,
  extractCompletedPayment,
  parsePaymentNote,
  readSquareConfig,
  verifySquareWebhookSignature,
} from "./square.js";
import {
  applyCompletedPayment,
  createPendingTransaction,
  deductForwarderLoadCredit,
  findTransactionByOrderId,
  findTransactionByReference,
  getOrCreateAccount,
  hasProcessedEvent,
  hasProcessedPayment,
  listRegionSubscriptions,
  updateAccount,
} from "./store.js";
import { evaluatePaywall, paywallResponse, publicRegionAccess } from "./paywall.js";
import { requestOrigin, resolveBillingUser } from "./identity.js";
import { json, methodNotAllowed, readRawBody } from "./http.js";
import { isNativeShellRequest } from "../native/shell.js";

function billingConfigured(env = process.env) {
  return readSquareConfig(env).billingConfigured;
}

export async function billingStatusPayload(user, env = process.env) {
  const config = readSquareConfig(env);
  if (!user?.id) {
    return {
      authenticated: false,
      billing_configured: config.billingConfigured,
      onboarding_paid: false,
      role: null,
      subscribed_regions: [],
      vehicle_count: 0,
      carrier_paid_until: null,
      load_credits: 0,
      qualifications: null,
      region_access: REGION_IDS.map((region) => ({ region, active: false })),
    };
  }
  const account = await getOrCreateAccount(user.id, { email: user.email });
  const subscriptions = await listRegionSubscriptions(user.id);
  return {
    authenticated: true,
    billing_configured: config.billingConfigured,
    onboarding_paid: Boolean(account.onboarding_paid),
    role: account.role,
    country: account.country,
    uk_vat: Boolean(account.uk_vat),
    subscribed_regions: account.subscribed_regions || [],
    vehicle_count: account.vehicle_count || 0,
    carrier_paid_until: account.carrier_paid_until,
    load_credits: Number(account.load_credits || 0),
    qualifications: account.qualifications || null,
    region_access: publicRegionAccess(account, subscriptions),
    subscriptions,
  };
}

export async function handleBillingStatus(req, res, env = process.env) {
  if (req.method !== "GET") return methodNotAllowed(res, "GET");
  const user = await resolveBillingUser(req, env);
  return json(res, 200, await billingStatusPayload(user, env));
}

export async function handleBillingCheckout(req, res, env = process.env, fetcher = fetch) {
  if (req.method !== "POST") return methodNotAllowed(res, "POST");
  if (isNativeShellRequest(req)) {
    return json(res, 403, {
      error: "Checkout is not available in the HaulSmart app.",
      code: "NATIVE_CHECKOUT_BLOCKED",
    });
  }
  const user = await resolveBillingUser(req, env);
  if (!user) return json(res, 401, { error: "Sign in before starting checkout.", code: "AUTH_REQUIRED" });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const country = String(body.country || "GB").toUpperCase();
  const ukVat = typeof body.ukVat === "boolean" ? body.ukVat : country === "GB";
  let quote;
  try {
    quote = quoteCheckout({ ...body, ukVat });
  } catch (error) {
    return json(res, 400, { error: error.message });
  }

  const account = await getOrCreateAccount(user.id, {
    email: user.email,
    role: body.role || quote.role,
    country,
    uk_vat: quote.ukVat,
  });
  if (body.role) await updateAccount(user.id, { role: body.role, country, uk_vat: quote.ukVat });

  const config = readSquareConfig(env);
  if (!config.checkoutConfigured) {
    return json(res, 503, {
      error: "Square checkout is not configured on this deployment.",
      billing_configured: false,
      quote,
    });
  }

  const referenceId = randomUUID();
  const idempotencyKey = String(body.idempotencyKey || `${user.id}:${quote.kind}:${referenceId}`).slice(0, 192);
  const origin = requestOrigin(req);
  try {
    const link = await createSquarePaymentLink({
      config,
      idempotencyKey,
      name: quote.description,
      amountMinor: quote.chargeMinor,
      currency: "GBP",
      paymentNote: buildPaymentNote({ accountId: user.id, kind: quote.kind, referenceId }),
      redirectUrl: `${origin}/billing/?paid=1`,
      fetcher,
    });
    await createPendingTransaction({
      user_id: user.id,
      kind: quote.kind,
      reference_id: referenceId,
      idempotency_key: idempotencyKey,
      amount_minor: quote.chargeMinor,
      currency: "GBP",
      ex_vat_gbp: quote.exVatGbp,
      vat_gbp: quote.vatGbp,
      uk_vat: quote.ukVat,
      quote: { ...quote, role: body.role || quote.role || account.role },
      square_payment_link_id: link.id,
      square_order_id: link.orderId,
    });
    return json(res, 200, {
      ok: true,
      billing_configured: true,
      checkout_url: link.url,
      payment_link_id: link.id,
      reference_id: referenceId,
      quote,
    });
  } catch (error) {
    return json(res, error.status && error.status < 500 ? 400 : 502, {
      error: error.message || "Square checkout failed.",
      billing_configured: true,
    });
  }
}

export async function handleSquareWebhook(req, res, env = process.env) {
  if (req.method !== "POST") return methodNotAllowed(res, "POST");
  const config = readSquareConfig(env);
  if (!config.webhookConfigured) {
    return json(res, 503, { error: "Square webhook verification is not configured.", billing_configured: billingConfigured(env) });
  }
  const rawBody = req.rawBody != null ? String(req.rawBody) : await readRawBody(req);
  const signature = req.headers["x-square-hmacsha256-signature"] || req.headers["X-Square-HmacSha256-Signature"];
  const valid = verifySquareWebhookSignature({
    rawBody,
    signatureHeader: signature,
    signatureKey: config.webhookSignatureKey,
    notificationUrl: config.notificationUrl,
  });
  if (!valid) return json(res, 403, { error: "Invalid Square webhook signature." });

  let event;
  try {
    event = JSON.parse(rawBody || "{}");
  } catch {
    return json(res, 400, { error: "Invalid webhook payload." });
  }

  const eventId = String(event.event_id || event.id || "");
  if (eventId && await hasProcessedEvent(eventId)) {
    return json(res, 200, { ok: true, duplicate: true });
  }

  const payment = extractCompletedPayment(event);
  if (!payment) {
    return json(res, 200, { ok: true, ignored: true });
  }
  if (await hasProcessedPayment(payment.paymentId)) {
    return json(res, 200, { ok: true, duplicate: true });
  }

  const note = parsePaymentNote(payment.note);
  const transaction = (note && await findTransactionByReference(note.referenceId))
    || await findTransactionByOrderId(payment.orderId);
  if (!transaction) {
    return json(res, 200, { ok: true, unmatched: true });
  }

  const result = await applyCompletedPayment({ transaction, payment, eventId });
  return json(res, 200, {
    ok: true,
    applied: Boolean(result.applied),
    duplicate: result.reason === "already_processed",
  });
}

/**
 * @param {any} req
 * @param {{ action?: string, region?: string, role?: string }} [gate]
 * @param {NodeJS.ProcessEnv} [env]
 */
export async function enforceExchangePaywall(req, gate = {}, env = process.env) {
  const { action, region, role } = gate;
  const user = await resolveBillingUser(req, env);
  const account = user ? await getOrCreateAccount(user.id, { email: user.email }) : null;
  const subscriptions = user ? await listRegionSubscriptions(user.id) : [];
  const result = evaluatePaywall({
    account,
    action,
    region,
    role: role || account?.role,
    subscriptions,
  });
  return { user, account, subscriptions, result };
}

export async function completeForwarderPost(user, account) {
  if (!user || account?.role !== "forwarder") return { ok: true, deducted: false, load_credits: account?.load_credits || 0 };
  const deducted = await deductForwarderLoadCredit(user.id);
  if (!deducted.ok) {
    return {
      ok: false,
      status: 402,
      code: "INSUFFICIENT_LOAD_CREDITS",
      error: "Prepaid load credits are required before posting a load.",
      load_credits: deducted.load_credits,
    };
  }
  return { ok: true, deducted: true, load_credits: deducted.load_credits };
}

export { paywallResponse };
