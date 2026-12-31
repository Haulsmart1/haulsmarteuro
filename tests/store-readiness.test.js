import test from "node:test";
import assert from "node:assert/strict";
import checkoutHandler from "../pages/api/billing/checkout.js";
import pingHandler from "../pages/api/exchange/driver-ping.js";
import pushHandler from "../pages/api/exchange/push-register.js";
import exchangeHandler from "../pages/api/exchange/[action].js";
import { resetBillingMemory, seedAccount, getAccount } from "../lib/billing/store.js";
import { insertLoad, listLoads, resetExchangeMemory } from "../lib/exchange/repository.js";
import { isNativeShellRequest, NATIVE_INACTIVE_MESSAGE } from "../lib/native/shell.js";
import { readFileSync } from "node:fs";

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

test("native shell detection uses the HaulSmart user agent and client header", () => {
  assert.equal(isNativeShellRequest({ headers: { "user-agent": "Mozilla/5.0 HaulSmartNative/1.0" } }), true);
  assert.equal(isNativeShellRequest({ headers: { "x-haulsmart-client": "native" } }), true);
  assert.equal(isNativeShellRequest({ headers: { "user-agent": "Mozilla/5.0" } }), false);
  assert.equal(NATIVE_INACTIVE_MESSAGE, "This account is not active yet.");
});

test("native checkout is blocked and does not create a Square payment", async () => {
  const res = mockRes();
  await checkoutHandler({
    method: "POST",
    headers: { "user-agent": "HaulSmartNative/1.0", host: "localhost:3000" },
    billingUser: { id: "user-checkout", email: "a@example.test" },
    body: { kind: "onboarding", ukVat: true, country: "GB" },
  }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.code, "NATIVE_CHECKOUT_BLOCKED");
  assert.equal(res.body.checkout_url, undefined);
});

test("driver GPS and push registration reject unauthenticated requests", async () => {
  const ping = mockRes();
  await pingHandler({ method: "POST", headers: {}, body: { transportId: "TR-1", lat: 50.1, lon: 14.4, region: "uk-eu" } }, ping);
  assert.equal(ping.statusCode, 401);
  const push = mockRes();
  await pushHandler({ method: "POST", headers: {}, body: { token: "abcd1234token", platform: "ios" } }, push);
  assert.equal(push.statusCode, 401);
});

test("authenticated GPS pings persist for the signed-in driver", async () => {
  resetExchangeMemory();
  const res = mockRes();
  await pingHandler({
    method: "POST",
    headers: {},
    billingUser: { id: "driver-1", email: "d@example.test" },
    body: { transportId: "TR-1", lat: 50.1, lon: 14.4, region: "uk-eu" },
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.demo, false);
  const read = mockRes();
  await pingHandler({
    method: "GET",
    headers: {},
    query: { transportId: "TR-1" },
    billingUser: { id: "driver-1", email: "d@example.test" },
  }, read);
  assert.equal(read.statusCode, 200);
  assert.equal(read.body.latest.lat, 50.1);
});

test("posted loads are stored on the shared board and deduct a credit", async () => {
  resetBillingMemory();
  resetExchangeMemory();
  await seedAccount("forwarder-paid", {
    onboarding_paid: true,
    role: "forwarder",
    load_credits: 2,
  });
  const posted = mockRes();
  await exchangeHandler({
    method: "POST",
    query: { action: "post-load" },
    headers: {},
    billingUser: { id: "forwarder-paid" },
    body: {
      region: "uk-eu",
      originCity: "Manchester",
      destCity: "Rotterdam",
      distanceKm: 400,
      vehicleSize: "semi-trailer",
      price: 2000,
      currency: "EUR",
      settings: { region: "uk-eu", minDistanceKm: 41, enforceMode: "block", rateFloors: { "semi-trailer": { eurPerKm: 1.3 } } },
    },
  }, posted);
  assert.equal(posted.statusCode, 200);
  assert.equal(posted.body.demo, false);
  assert.equal(posted.body.credit_deducted, true);
  assert.equal((await getAccount("forwarder-paid")).load_credits, 1);
  const listed = await listLoads("uk-eu", "carrier-1");
  assert.equal(listed.some((load) => load.originCity === "Manchester"), true);
});

test("report and block actions require an activated account", async () => {
  resetBillingMemory();
  resetExchangeMemory();
  await seedAccount("reporter-1", { onboarding_paid: true, role: "forwarder", load_credits: 3 });
  await insertLoad({ id: "L-REP", region: "uk-eu", originCity: "Leeds", destCity: "Hull", status: "open" }, "owner-2");
  const report = mockRes();
  await exchangeHandler({
    method: "POST",
    query: { action: "report" },
    headers: {},
    billingUser: { id: "reporter-1" },
    body: { region: "uk-eu", targetType: "load", targetId: "L-REP", reason: "spam" },
  }, report);
  assert.equal(report.statusCode, 200);
  const block = mockRes();
  await exchangeHandler({
    method: "POST",
    query: { action: "block" },
    headers: {},
    billingUser: { id: "reporter-1" },
    body: { region: "uk-eu", blockedId: "owner-2" },
  }, block);
  assert.equal(block.statusCode, 200);
  const visible = await listLoads("uk-eu", "reporter-1");
  assert.equal(visible.some((load) => load.id === "L-REP"), false);
});

test("privacy, terms and delete-account pages exist for store review", () => {
  const privacy = readFileSync(new URL("../pages/privacy.js", import.meta.url), "utf8");
  const terms = readFileSync(new URL("../pages/terms.js", import.meta.url), "utf8");
  const del = readFileSync(new URL("../pages/delete-account.js", import.meta.url), "utf8");
  assert.match(privacy, /Location/);
  assert.match(privacy, /Delete/);
  assert.match(terms, /Report/);
  assert.match(del, /Delete your HaulSmart account/);
});
