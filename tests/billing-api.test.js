import test from "node:test";
import assert from "node:assert/strict";
import statusHandler from "../pages/api/billing/status.js";
import checkoutHandler from "../pages/api/billing/checkout.js";
import webhookHandler from "../pages/api/webhooks/square.js";
import exchangeHandler from "../pages/api/exchange/[action].js";
import { DEFAULT_WEBHOOK_NOTIFICATION_URL, signSquareWebhook } from "../lib/billing/square.js";
import {
  createPendingTransaction,
  getAccount,
  resetBillingMemory,
  seedAccount,
} from "../lib/billing/store.js";

function mockRes() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
}

test("billing status reports billing_configured false without Square env vars", async () => {
  const previous = { ...process.env };
  delete process.env.SQUARE_ACCESS_TOKEN;
  delete process.env.SQUARE_ENVIRONMENT;
  delete process.env.SQUARE_LOCATION_ID;
  const res = mockRes();
  await statusHandler({ method: "GET", headers: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.billing_configured, false);
  assert.equal(res.body.onboarding_paid, false);
  process.env.SQUARE_ACCESS_TOKEN = previous.SQUARE_ACCESS_TOKEN;
  process.env.SQUARE_ENVIRONMENT = previous.SQUARE_ENVIRONMENT;
  process.env.SQUARE_LOCATION_ID = previous.SQUARE_LOCATION_ID;
});

test("checkout without Square config does not crash and returns billing_configured false", async () => {
  resetBillingMemory();
  const res = mockRes();
  await checkoutHandler({
    method: "POST",
    headers: { host: "localhost:3000" },
    billingUser: { id: "user-checkout", email: "a@example.test" },
    body: { kind: "onboarding", ukVat: true, country: "GB" },
  }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.billing_configured, false);
  assert.equal(res.body.quote.incVatGbp, 72);
});

test("Square webhook rejects invalid signatures and ignores duplicate completed payments", async () => {
  resetBillingMemory();
  process.env.SQUARE_WEBHOOK_SIGNATURE_KEY = "test-signature-key";
  process.env.SQUARE_WEBHOOK_NOTIFICATION_URL = DEFAULT_WEBHOOK_NOTIFICATION_URL;
  await seedAccount("user-pay", { role: "forwarder" });
  await createPendingTransaction({
    user_id: "user-pay",
    kind: "forwarder_credits",
    reference_id: "ref-credits-1",
    idempotency_key: "idem-1",
    amount_minor: 3000,
    ex_vat_gbp: 25,
    vat_gbp: 5,
    uk_vat: true,
    quote: { loads: 10, role: "forwarder" },
    square_order_id: "order-1",
  });

  const event = {
    event_id: "evt-pay-1",
    type: "payment.updated",
    data: {
      type: "payment",
      object: {
        payment: {
          id: "pay-1",
          status: "COMPLETED",
          order_id: "order-1",
          note: "HS|user-pay|forwarder_credits|ref-credits-1",
          amount_money: { amount: 3000, currency: "GBP" },
        },
      },
    },
  };
  const rawBody = JSON.stringify(event);

  const invalid = mockRes();
  await webhookHandler({
    method: "POST",
    headers: { "x-square-hmacsha256-signature": "invalid" },
    rawBody,
  }, invalid);
  assert.equal(invalid.statusCode, 403);

  const signature = signSquareWebhook(DEFAULT_WEBHOOK_NOTIFICATION_URL, rawBody, "test-signature-key");
  const first = mockRes();
  await webhookHandler({
    method: "POST",
    headers: { "x-square-hmacsha256-signature": signature },
    rawBody,
  }, first);
  assert.equal(first.statusCode, 200);
  assert.equal(first.body.applied, true);
  assert.equal((await getAccount("user-pay")).load_credits, 10);

  const replay = mockRes();
  await webhookHandler({
    method: "POST",
    headers: { "x-square-hmacsha256-signature": signature },
    rawBody,
  }, replay);
  assert.equal(replay.statusCode, 200);
  assert.equal(replay.body.duplicate, true);
  assert.equal((await getAccount("user-pay")).load_credits, 10);
});

async function callExchange(action, user, body = {}) {
  const res = mockRes();
  await exchangeHandler({
    method: "POST",
    query: { action },
    headers: {},
    billingUser: user,
    body: { region: "uk-eu", ...body },
  }, res);
  return res;
}

test("exchange APIs return 402 for unpaid onboarding, expired carrier region and 0 forwarder credits", async () => {
  resetBillingMemory();
  const unpaid = await callExchange("list-loads", { id: "unpaid-1" });
  assert.equal(unpaid.statusCode, 402);
  assert.equal(unpaid.body.code, "ONBOARDING_REQUIRED");

  await seedAccount("carrier-expired", {
    onboarding_paid: true,
    role: "carrier",
    subscribed_regions: ["uk-eu"],
    carrier_paid_until: "2020-01-01T00:00:00.000Z",
  });
  const expired = await callExchange("parse-search", { id: "carrier-expired" }, { text: "Warsaw" });
  assert.equal(expired.statusCode, 402);
  assert.equal(expired.body.code, "REGION_SUBSCRIPTION_REQUIRED");

  await seedAccount("forwarder-empty", {
    onboarding_paid: true,
    role: "forwarder",
    load_credits: 0,
  });
  const empty = await callExchange("post-load", { id: "forwarder-empty" }, {
    distanceKm: 400,
    vehicleSize: "semi-trailer",
    price: 2000,
    currency: "EUR",
  });
  assert.equal(empty.statusCode, 402);
  assert.equal(empty.body.code, "INSUFFICIENT_LOAD_CREDITS");
});

test("successful forwarder post-load deducts one credit atomically", async () => {
  resetBillingMemory();
  await seedAccount("forwarder-paid", {
    onboarding_paid: true,
    role: "forwarder",
    load_credits: 2,
  });
  const posted = await callExchange("post-load", { id: "forwarder-paid" }, {
    distanceKm: 400,
    vehicleSize: "semi-trailer",
    price: 2000,
    currency: "EUR",
    settings: { region: "uk-eu", minDistanceKm: 41, enforceMode: "block", rateFloors: { "semi-trailer": { eurPerKm: 1.3 } } },
  });
  assert.equal(posted.statusCode, 200);
  assert.equal(posted.body.credit_deducted, true);
  assert.equal((await getAccount("forwarder-paid")).load_credits, 1);
});
