import test from "node:test";
import assert from "node:assert/strict";
import fuelHandler from "../pages/api/exchange/fuel-surcharge.js";
import exchangeHandler from "../pages/api/exchange/[action].js";
import { resetBillingMemory, seedAccount } from "../lib/billing/store.js";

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

async function callFuel(method, query = {}, body = {}) {
  const res = mockRes();
  await fuelHandler({ method, query, body, headers: {} }, res);
  return res;
}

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

const ALL_IN = { allInclusive: true };
const QUALIFIED = {
  operator_licence: true,
  international_operator_licence: true,
  adr_classes: ["2", "3", "4", "5", "6", "8", "9"],
  adr_class_1: false,
  adr_class_7: false,
};

test("GET and POST /api/exchange/fuel-surcharge stay public and return regional benchmarks", async () => {
  const get = await callFuel("GET", { region: "us", propulsion: "diesel", distanceMiles: "250", baseRate: "900" });
  assert.equal(get.statusCode, 200);
  assert.equal(get.body.paywall, false);
  assert.equal(get.body.benchmarks.fuels.diesel.usd, 4.786);
  assert.ok(get.body.calculation.surchargeTotal >= 0);
  const post = await callFuel("POST", {}, { region: "au", propulsion: "hydrogen", distanceKm: 600, baseRate: 2100 });
  assert.equal(post.statusCode, 200);
  assert.ok(post.body.calculation.co2SavedKg > 0);
  assert.ok(post.body.greenRate.allInRate >= post.body.greenRate.baseRate);
});

test("fuel surcharge API never crashes offline and supports all four regions", async () => {
  for (const region of ["uk-eu", "us", "asia", "au"]) {
    const res = await callFuel("GET", { region, all: region === "uk-eu" ? "1" : "" });
    assert.equal(res.statusCode, 200);
    assert.ok(res.body.benchmarks);
  }
});

async function paidCarrier(id, qualifications) {
  await seedAccount(id, {
    onboarding_paid: true,
    role: "forwarder",
    load_credits: 8,
    qualifications,
  });
}

test("unqualified carriers are blocked with 403 QUALIFICATION_REQUIRED using regional licence names", async () => {
  resetBillingMemory();
  await paidCarrier("van-only", { operator_licence: false, van_only: true, adr_classes: [] });
  const hgv = await callExchange("counter-offer", { id: "van-only" }, {
    offer: { price: 1800, currency: "EUR", rateInclusions: ALL_IN },
    load: { id: "L-HGV", region: "uk-eu", vehicleSize: "semi-trailer", originCountry: "DE", destCountry: "DE", price: 1600, currency: "EUR", distanceKm: 400 },
  });
  assert.equal(hgv.statusCode, 403);
  assert.equal(hgv.body.code, "QUALIFICATION_REQUIRED");
  assert.match(hgv.body.reasons[0].requirement, /Operator's Licence|Community Licence/);

  const intl = await callExchange("counter-offer", { id: "van-only" }, {
    offer: { price: 1800, currency: "EUR", rateInclusions: ALL_IN },
    load: { id: "L-INT", region: "uk-eu", vehicleSize: "van", bodyType: "panel-van-lwb", originCountry: "GB", destCountry: "FR", price: 900, currency: "EUR", distanceKm: 400 },
  });
  assert.equal(intl.statusCode, 403);
  assert.match(intl.body.missing.join(" "), /International|Community Licence/);

  await paidCarrier("us-light", { operator_licence: true, international_operator_licence: false, adr_classes: [] });
  const hazmat = await callExchange("accept-load", { id: "us-light" }, {
    region: "us",
    load: { id: "L-HM", region: "us", vehicleSize: "dry-van-53", adr: true, adrClass: "3", originCountry: "US", destCountry: "US", price: 2200, currency: "USD" },
    acceptance: { rateInclusions: ALL_IN, price: 2200 },
  });
  assert.equal(hazmat.statusCode, 403);
  assert.match(hazmat.body.missing.join(" "), /HAZMAT|H-Endorsement/);

  await paidCarrier("adr-standard", QUALIFIED);
  const class1 = await callExchange("counter-offer", { id: "adr-standard" }, {
    offer: { price: 4000, currency: "EUR", rateInclusions: ALL_IN },
    load: { id: "L-EX", region: "uk-eu", vehicleSize: "semi-trailer", adr: true, adrClass: "1.1", originCountry: "DE", destCountry: "DE", price: 3000, currency: "EUR", distanceKm: 300 },
  });
  assert.equal(class1.statusCode, 403);
  assert.equal(class1.body.reasons.some((reason) => reason.code === "ADR_CLASS_1"), true);

  const class7 = await callExchange("counter-offer", { id: "adr-standard" }, {
    region: "au",
    offer: { price: 5000, currency: "AUD", rateInclusions: ALL_IN },
    load: { id: "L-RAD", region: "au", vehicleSize: "semi-trailer", adr: true, adrClass: "7", originCountry: "AU", destCountry: "AU", price: 4200, currency: "AUD", distanceKm: 500 },
  });
  assert.equal(class7.statusCode, 403);
  assert.match(class7.body.missing.join(" "), /ARPANSA|Radiation/);
});

test("qualified carriers can counter-offer and missing inclusions return 400", async () => {
  resetBillingMemory();
  await paidCarrier("qualified-1", { ...QUALIFIED, adr_class_1: true, adr_class_7: true });
  const missing = await callExchange("counter-offer", { id: "qualified-1" }, {
    offer: { price: 1800, currency: "EUR" },
    load: { id: "L-OK", region: "uk-eu", vehicleSize: "semi-trailer", originCountry: "DE", destCountry: "DE", price: 1600, currency: "EUR", distanceKm: 400 },
  });
  assert.equal(missing.statusCode, 400);
  assert.equal(missing.body.code, "INCLUSIONS_DECLARATION_REQUIRED");

  const ok = await callExchange("counter-offer", { id: "qualified-1" }, {
    offer: { price: 1800, currency: "EUR", rateInclusions: ALL_IN, validUntil: "2027-01-02T00:00:00Z" },
    load: { id: "L-OK", region: "uk-eu", vehicleSize: "semi-trailer", originCountry: "DE", destCountry: "DE", price: 1600, currency: "EUR", distanceKm: 400, allowCounterOffers: true },
  });
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.body.ok, true);

  const itemised = await callExchange("accept-load", { id: "qualified-1" }, {
    load: { id: "L-SEA", region: "uk-eu", vehicleSize: "semi-trailer", originCountry: "GB", destCountry: "FR", price: 1900, currency: "EUR", distanceKm: 500 },
    acceptance: {
      price: 1900,
      rateInclusions: {
        allInclusive: false,
        tollsIncluded: true,
        ferriesIncluded: true,
        customsPortIncluded: false,
        waitingTimeIncluded: false,
        inclusionsNote: "Customs billed at cost",
      },
    },
  });
  assert.equal(itemised.statusCode, 200);
  assert.match(itemised.body.order.inclusionsSummary, /Itemised/);
});

test("live board actions remain behind the prepaid paywall", async () => {
  resetBillingMemory();
  const unpaid = await callExchange("counter-offer", { id: "no-pay" }, {
    offer: { price: 1800, currency: "EUR", rateInclusions: ALL_IN },
    load: { id: "L-OK", region: "uk-eu", vehicleSize: "van", price: 1600, currency: "EUR" },
  });
  assert.equal(unpaid.statusCode, 402);
});
