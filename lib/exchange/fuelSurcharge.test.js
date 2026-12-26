import test from "node:test";
import assert from "node:assert/strict";
import { calculateFuelSurcharge, getAllRegionalBenchmarks, getRegionalBenchmarks } from "./fuelSurcharge.js";
import { evaluatePostingGuard } from "./postingGuard.js";
import { defaultSettingsForRegion } from "./regions.js";
import { specialistCounterOfferPreset, specialistSupplementGuidance, suggestMarketRate } from "./pricing.js";
import { catalogForRegion, bodyTypesForRegion } from "./catalog.js";
import { evaluateCarrierQualification } from "./qualification.js";
import { acceptLoad, validateCounterOffer } from "./counterOffer.js";
import { validateRateInclusions } from "./rateInclusions.js";
import { parseSearchQuery } from "./searchParser.js";
import { milesToKm } from "./units.js";

const REGIONS = ["uk-eu", "us", "asia", "au"];
const PROPULSIONS = ["diesel", "hvo", "bio-lng", "ev", "hydrogen"];

test("all four regions publish deterministic fuel benchmarks without API keys", () => {
  const all = getAllRegionalBenchmarks({});
  assert.equal(all.updatedLabel, "Benchmark updated");
  for (const region of REGIONS) {
    const pack = getRegionalBenchmarks(region, {});
    assert.ok(pack.source);
    assert.ok(pack.updatedAt);
    for (const propulsion of PROPULSIONS) {
      assert.ok(pack.fuels[propulsion], `${region} ${propulsion}`);
    }
  }
  assert.equal(getRegionalBenchmarks("uk-eu", {}).fuels.diesel.gbp, 1.817);
  assert.equal(getRegionalBenchmarks("us", {}).fuels.diesel.usd, 4.786);
});

test("FSC clamps zero or negative fuel deltas and prices every propulsion in every region", () => {
  for (const region of REGIONS) {
    for (const propulsion of PROPULSIONS) {
      const up = calculateFuelSurcharge({
        region,
        propulsion,
        vehicleSize: region === "us" ? "dry-van-53" : region === "au" ? "semi-trailer" : region === "asia" ? "wing-van" : "semi-trailer",
        distanceKm: region === "us" ? milesToKm(400) : 400,
        baseRate: 1000,
      });
      assert.ok(up.surchargeTotal >= 0, `${region} ${propulsion}`);
      assert.equal(up.allInTotal, Math.round((up.baseHaulage + up.surchargeTotal) * 100) / 100);
      if (propulsion !== "diesel") assert.ok(up.co2SavedKg > 0, `${region} ${propulsion} CO2`);
      const down = calculateFuelSurcharge({
        region,
        propulsion,
        distanceKm: 400,
        baseRate: 1000,
        currentFuelPrice: 0.5,
        baseFuelPrice: 1.5,
      });
      assert.equal(down.surchargeTotal, 0);
      assert.equal(down.clampedNegativeDelta, true);
    }
  }
});

test("fuel-adjusted anti-undercutting floor blocks disguised below-floor all-in rates", () => {
  const settings = defaultSettingsForRegion("uk-eu");
  const spiked = evaluatePostingGuard({
    region: "uk-eu",
    distanceKm: 400,
    vehicleSize: "semi-trailer",
    price: 1.3 * 400,
    currency: "EUR",
    currentFuelPrice: 2.4,
    baseFuelPrice: 1.35,
  }, settings);
  assert.equal(spiked.ok, false);
  assert.ok(spiked.fuelSurcharge > 0);
  assert.match(spiked.breakdown, /Base floor/);
  assert.match(spiked.issues[0].message, /Effective minimum/);
  const covered = evaluatePostingGuard({
    region: "uk-eu",
    distanceKm: 400,
    vehicleSize: "semi-trailer",
    price: spiked.minPrice,
    currency: "EUR",
    currentFuelPrice: 2.4,
    baseFuelPrice: 1.35,
  }, settings);
  assert.equal(covered.ok, true);
});

test("green fleet floors block below-floor EV HVO Bio-LNG and hydrogen posts", () => {
  const settings = defaultSettingsForRegion("uk-eu");
  const diesel = evaluatePostingGuard({ region: "uk-eu", distanceKm: 400, vehicleSize: "semi-trailer", price: 9999, currency: "EUR" }, settings);
  for (const propulsion of ["hvo", "bio-lng", "ev", "hydrogen"]) {
    const cheap = evaluatePostingGuard({
      region: "uk-eu",
      distanceKm: 400,
      vehicleSize: "semi-trailer",
      propulsion,
      price: diesel.dieselFloorPrice,
      currency: "EUR",
    }, settings);
    assert.equal(cheap.ok, false, propulsion);
    assert.ok(cheap.minPrice > diesel.dieselFloorPrice, propulsion);
    const ok = evaluatePostingGuard({
      region: "uk-eu",
      distanceKm: 400,
      vehicleSize: "semi-trailer",
      propulsion,
      price: cheap.minPrice,
      currency: "EUR",
    }, settings);
    assert.equal(ok.ok, true, propulsion);
  }
});

test("pricing co-pilot returns base, FSC, all-in, CO2 and specialist ranges", () => {
  const rate = suggestMarketRate({
    region: "uk-eu",
    distanceKm: 800,
    vehicleSize: "semi-trailer",
    propulsion: "ev",
    bodyType: "low-loader",
    adr: true,
    adrClass: "3",
  });
  assert.ok(rate.baseRate > 0);
  assert.ok(rate.fuelSurcharge >= 0);
  assert.equal(rate.allInRate, Math.round((rate.baseRate + rate.fuelSurcharge) * 100) / 100);
  assert.ok(rate.co2SavedKg > 0);
  assert.ok(rate.specialistSupplement.maxTotal > rate.specialistSupplement.minTotal);
  assert.match(rate.explanation, /green-fleet|fuel surcharge/i);
});

test("specialist and ADR supplements stay a range and Class 1 / Class 7 are a separate league", () => {
  const lowLoader = specialistSupplementGuidance({ region: "uk-eu", bodyType: "low-loader" });
  assert.ok(lowLoader.items.some((item) => item.id === "low-loader"));
  assert.ok(lowLoader.maxPerDistance > lowLoader.minPerDistance);
  const walking = specialistSupplementGuidance({ region: "us", bodyType: "walking-floor" });
  assert.ok(walking.items.some((item) => item.id === "walking-floor"));
  const tanker = specialistSupplementGuidance({ region: "au", bodyType: "fuel-tanker" });
  assert.ok(tanker.items.some((item) => item.id === "fuel-tanker"));
  const standardAdr = specialistSupplementGuidance({ region: "uk-eu", adr: true, adrClass: "9" });
  assert.equal(standardAdr.highSecurity, false);
  const explosives = specialistSupplementGuidance({ region: "uk-eu", adr: true, adrClass: "1.1" });
  assert.equal(explosives.highSecurity, true);
  assert.match(explosives.explanation, /Bespoke Quote/);
  const radio = specialistSupplementGuidance({ region: "us", adr: true, adrClass: "7" });
  assert.equal(radio.league, "high-security");
  const preset = specialistCounterOfferPreset({
    region: "uk-eu",
    distanceKm: 500,
    vehicleSize: "semi-trailer",
    bodyType: "low-loader",
    adr: true,
    adrClass: "3",
    price: 700,
    currency: "EUR",
  });
  assert.ok(preset.price > 700);
  assert.ok(preset.specialistSupplement > 0);
});

test("expanded catalog is selectable in every region and search parses specialist kit", () => {
  for (const region of REGIONS) {
    const bodies = bodyTypesForRegion(region);
    assert.ok(bodies.includes("low-loader"));
    assert.ok(bodies.includes("walking-floor"));
    assert.ok(bodies.includes("fuel-tanker"));
    assert.ok(catalogForRegion(region).some((item) => item.id === "crane"));
  }
  const parsed = parseSearchQuery("low loader walking floor HVO IT 36061 to PL 03-044", undefined, "uk-eu");
  assert.equal(parsed.bodyType, "walking-floor");
  assert.equal(parsed.propulsion, "hvo");
});

test("qualification gates name regional licences and keep Class 1 / 7 off standard ADR", () => {
  const ukHgv = evaluateCarrierQualification({ region: "uk-eu", vehicleSize: "semi-trailer", originCountry: "IT", destCountry: "PL" }, {});
  assert.equal(ukHgv.ok, false);
  assert.match(ukHgv.reasons.map((item) => item.requirement).join(" "), /Operator's Licence|Community Licence/);
  const usHgv = evaluateCarrierQualification({ region: "us", vehicleSize: "dry-van-53" }, { operator_licence: false });
  assert.match(usHgv.missing.join(" "), /FMCSA USDOT/);
  const au = evaluateCarrierQualification({ region: "au", vehicleSize: "b-double", interstate: true, originCity: "Sydney", destCity: "Melbourne" }, { operator_licence: true });
  assert.match(JSON.stringify(au.reasons), /NHVR|Biosecurity|Interstate/);
  const class1 = evaluateCarrierQualification(
    { region: "uk-eu", vehicleSize: "semi-trailer", adr: true, adrClass: "1.1", originCountry: "DE", destCountry: "DE" },
    { operator_licence: true, international_operator_licence: true, adr_classes: ["2", "3", "4", "5", "6", "8", "9"] },
  );
  assert.equal(class1.ok, false);
  assert.equal(class1.reasons.some((item) => item.code === "ADR_CLASS_1"), true);
  const class7 = evaluateCarrierQualification(
    { region: "asia", vehicleSize: "cross-border", adr: true, adrClass: "7" },
    { operator_licence: true, adr_classes: ["9"], adr_class_7: false },
  );
  assert.match(class7.reasons.map((item) => item.requirement).join(" "), /Atomic\/Radiation|Class 7/);
  const qualified = evaluateCarrierQualification(
    { region: "uk-eu", vehicleSize: "semi-trailer", adr: true, adrClass: "1.2", originCountry: "GB", destCountry: "GB" },
    { operator_licence: true, adr_class_1: true },
  );
  assert.equal(qualified.ok, true);
  const van = evaluateCarrierQualification({ region: "uk-eu", vehicleSize: "van", bodyType: "panel-van-lwb", originCountry: "GB", destCountry: "GB" }, {});
  assert.equal(van.ok, true);
});

test("rate inclusions are required for counter-offers and acceptances", () => {
  const load = { id: "L-1", region: "uk-eu", price: 1200, currency: "EUR", distanceKm: 400, vehicleSize: "semi-trailer", originCountry: "GB", destCountry: "FR", allowCounterOffers: true };
  const missing = validateCounterOffer({ price: 1200, currency: "EUR" }, load);
  assert.equal(missing.ok, false);
  const allIn = validateRateInclusions({ allInclusive: true }, load);
  assert.equal(allIn.ok, true);
  assert.match(allIn.summary, /All-inclusive/);
  const itemised = validateRateInclusions({
    allInclusive: false,
    tollsIncluded: true,
    ferriesIncluded: false,
    customsPortIncluded: true,
    waitingTimeIncluded: false,
    inclusionsNote: "Ferry billed at cost",
  }, load);
  assert.equal(itemised.ok, true);
  assert.equal(itemised.ferryHighlight, true);
  const accepted = acceptLoad(load, { rateInclusions: { allInclusive: true }, price: 1200 });
  assert.equal(accepted.ok, true);
  assert.match(accepted.order.inclusionsSummary, /All-inclusive/);
  const rejected = acceptLoad(load, { price: 1200 });
  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, "INCLUSIONS_DECLARATION_REQUIRED");
});
