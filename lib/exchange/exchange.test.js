import test from "node:test";
import assert from "node:assert/strict";
import { calculateSdrLiability } from "./sdr.js";
import { parseAdr, verifyAdrCompliance } from "./adr.js";
import { parseSearchQuery } from "./searchParser.js";
import { parseFreightIntake } from "./intakeParser.js";
import { suggestMarketRate, rateBreakdown } from "./pricing.js";
import { rankCarriers, trustRiskScore } from "./matching.js";
import { parseComplianceDocument } from "./compliance.js";
import { evaluatePostingGuard } from "./postingGuard.js";
import { validateCounterOffer, acceptCounterOffer } from "./counterOffer.js";
import { resolveRegion, getRegion, defaultSettingsForRegion } from "./regions.js";
import { convertDistance, convertMoney, kgToLb, milesToKm } from "./units.js";
import { calculateLiability } from "./liability.js";
import { seedWorkspace } from "./seed.js";
import { draftNegotiationReply, translateText } from "./negotiation.js";

test("CMR/SDR liability uses 8.33 SDR per kg", () => {
  const result = calculateSdrLiability(1000);
  assert.equal(result.liabilitySdr, 8330);
  assert.ok(result.liabilityEur > 0);
  assert.ok(result.liabilityGbp > 0);
});

test("ADR parser extracts UN3480 first-class fields", () => {
  const adr = parseAdr("ADR UN3480 class 9 packing group II tunnel E limited quantities");
  assert.equal(adr.unNumber, "UN3480");
  assert.equal(adr.class, "9");
  assert.equal(adr.packingGroup, "II");
  assert.equal(adr.tunnelCode, "E");
  assert.equal(adr.limitedQuantities, true);
  const check = verifyAdrCompliance(adr, {});
  assert.equal(check.required, true);
  assert.ok(check.prompts.length >= 3);
});

test("natural language search parses the sample European lane", () => {
  const parsed = parseSearchQuery("13.6m ADR curtainsider IT 36061 to PL 03-044, 4t, Jan 7");
  assert.equal(parsed.origin.country, "IT");
  assert.equal(parsed.destination.country, "PL");
  assert.equal(parsed.bodyType, "curtainsider");
  assert.equal(parsed.weightT, 4);
  assert.equal(parsed.adr, true);
  assert.equal(parsed.loadingDate, "2027-01-07");
});

test("natural language search parses city-name lanes in every region", () => {
  const us = parseSearchQuery("Dallas, TX to Chicago, IL 53ft dry van 20,000 lb Jan 7", undefined, "us");
  assert.equal(us.origin.city, "Dallas");
  assert.equal(us.destination.city, "Chicago");
  assert.equal(us.vehicleSize, "dry-van-53");
  assert.equal(us.bodyType, "dry-van");
  const asia = parseSearchQuery("Singapore → Kuala Lumpur", undefined, "asia");
  assert.equal(asia.origin.city, "Singapore");
  assert.equal(asia.destination.city, "Kuala Lumpur");
  const au = parseSearchQuery("Sydney to Melbourne B-Double", undefined, "au");
  assert.equal(au.origin.city, "Sydney");
  assert.equal(au.destination.city, "Melbourne");
});

test("intake extracts multi-stop ADR freight", () => {
  const draft = parseFreightIntake("Collect IT 36061 UN3480 class 9 PG II, 12 pallets, 4t, deliver PL 03-044, 30 days SafePay");
  assert.ok(draft.stops.length >= 2);
  assert.equal(draft.adr.unNumber, "UN3480");
  assert.equal(draft.paymentTerms, "SafePay");
});

test("pricing and matching return explainable ranks", () => {
  const rate = suggestMarketRate({ distanceKm: 800, vehicleSize: "semi-trailer", adr: true, region: "uk-eu" });
  assert.ok(rate.haulage > 0);
  const ranked = rankCarriers(
    { originCountry: "IT", originPostcode: "36061", vehicleSize: "semi-trailer", bodyType: "curtainsider", adr: true, weightT: 4 },
    seedWorkspace("uk-eu").carriers,
  );
  assert.ok(ranked[0].score >= ranked[ranked.length - 1].score);
  assert.ok(trustRiskScore({ rating: 4.8, tenureMonths: 24, avgPaymentDays: 20, disputes: 0, certificates: ["ADR"] }).score > 70);
});

test("compliance OCR flags expiry and offers a guided fix", () => {
  const expired = parseComplianceDocument("OCP CMR liability policy number HS-OCP-1 coverage EUR 100000 expiry 2020-01-01", "ocp.pdf", "uk-eu");
  assert.equal(expired.expired, true);
  assert.match(expired.guidedFix, /expired/i);
});

test("posting guard blocks short and underpriced UK-EU loads at the boundary", () => {
  const settings = defaultSettingsForRegion("uk-eu");
  const short = evaluatePostingGuard({ region: "uk-eu", distanceKm: 39.9, vehicleSize: "semi-trailer", price: 5000, currency: "EUR" }, settings);
  assert.equal(short.ok, false);
  assert.equal(short.issues[0].code, "MIN_DISTANCE");
  const dieselOnly = evaluatePostingGuard({ region: "uk-eu", distanceKm: 41, vehicleSize: "semi-trailer", price: 1.3 * 41, currency: "EUR" }, settings);
  assert.equal(dieselOnly.distanceKm, 41);
  assert.equal(dieselOnly.dieselFloorPrice, 53.3);
  const atMin = evaluatePostingGuard({ region: "uk-eu", distanceKm: 41, vehicleSize: "semi-trailer", price: dieselOnly.minPrice, currency: "EUR" }, settings);
  assert.equal(atMin.ok, true);
  const cheap = evaluatePostingGuard({ region: "uk-eu", distanceKm: 400, vehicleSize: "van", price: 10, currency: "EUR" }, settings);
  assert.equal(cheap.ok, false);
  assert.ok(cheap.issues.some((issue) => issue.code === "RATE_FLOOR"));
});

test("counter-offer validation, accept conversion and disabled toggle", () => {
  const load = seedWorkspace("uk-eu").loads[0];
  const offer = { id: "CO-T", price: load.price, currency: "EUR", carrierId: "C-NORD", carrierName: "Nordic", trustScore: 88, validUntil: "2027-01-01T00:00:00Z", rateInclusions: { allInclusive: true } };
  const check = validateCounterOffer(offer, load);
  assert.equal(check.ok, true);
  const accepted = acceptCounterOffer(load, offer);
  assert.equal(accepted.ok, true);
  assert.equal(accepted.order.status, "confirmed");
  const blocked = validateCounterOffer(offer, { ...load, allowCounterOffers: false });
  assert.equal(blocked.ok, false);
});

test("region switcher resolves URL over stored preference", () => {
  assert.equal(resolveRegion({ queryRegion: "us", storedRegion: "au" }), "us");
  assert.equal(resolveRegion({ storedRegion: "asia" }), "asia");
  assert.equal(resolveRegion({}), "uk-eu");
  assert.equal(getRegion("au").defaultCurrency, "AUD");
});

test("unit and currency conversions stay consistent across regions", () => {
  assert.equal(Math.round(milesToKm(100)), 161);
  assert.equal(Math.round(convertDistance(160.9344, "km", "mi")), 100);
  assert.ok(convertMoney(100, "GBP", "EUR") > 100);
  assert.ok(kgToLb(1000) > 2200);
  const us = rateBreakdown(2150, "USD", milesToKm(1000));
  assert.ok(us.usdPerMile > 2);
});

test("regional floors, demo data and compliance adapt to US, Asia and Australia", () => {
  const usGuard = evaluatePostingGuard({ region: "us", distanceMiles: 49, distanceKm: milesToKm(49), vehicleSize: "dry-van-53", price: 4000, currency: "USD" }, defaultSettingsForRegion("us"));
  assert.equal(usGuard.ok, false);
  const usFloor = evaluatePostingGuard({ region: "us", distanceKm: milesToKm(200), vehicleSize: "dry-van-53", price: 2.15 * 200, currency: "USD" }, defaultSettingsForRegion("us"));
  const usOk = evaluatePostingGuard({ region: "us", distanceKm: milesToKm(200), vehicleSize: "dry-van-53", price: usFloor.minPrice, currency: "USD" }, defaultSettingsForRegion("us"));
  assert.equal(usOk.ok, true);
  const au = parseComplianceDocument("NHVR CoR ABN 51824753556 GST expiry 2027-01-10", "", "au");
  assert.equal(au.kind, "nhvr");
  const usDoc = parseComplianceDocument("DOT 1234567 MC 998877 FMCSA", "", "us");
  assert.equal(usDoc.authority.dot, "1234567");
  assert.equal(seedWorkspace("us").loads[0].currency, "USD");
  assert.equal(seedWorkspace("asia").loads[0].currency, "USD");
  assert.equal(seedWorkspace("au").loads[0].currency, "AUD");
  const carmack = calculateLiability({ region: "us", grossWeightKg: 10000, cargoValue: 12000 });
  assert.match(carmack.scheme, /Carmack/);
  const auLiab = calculateLiability({ region: "au", grossWeightKg: 20000 });
  assert.match(auLiab.scheme, /Chain of Responsibility/);
});

test("Asia negotiation languages draft and translate", () => {
  const zh = draftNegotiationReply({ intent: "accept", language: "zh", loadRef: "L-SGMY" });
  assert.match(zh.text, /您好|接受/);
  const translated = translateText("Hello", "en", "ja");
  assert.notEqual(translated.text, "Hello");
});
