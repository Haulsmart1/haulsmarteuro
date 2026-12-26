import test from "node:test";
import assert from "node:assert/strict";
import {
  applyUkVat,
  quoteCarrier,
  quoteForwarder,
  quoteOnboarding,
} from "./pricing.js";

test("onboarding is £60 ex VAT and £72 with 20% UK VAT", () => {
  const ex = quoteOnboarding({ ukVat: false });
  assert.equal(ex.exVatGbp, 60);
  assert.equal(ex.incVatGbp, 60);
  assert.equal(ex.display.EUR, 69);
  assert.equal(ex.display.USD, 79);
  assert.equal(ex.display.AUD, 119);
  const uk = quoteOnboarding({ ukVat: true });
  assert.equal(uk.vatGbp, 12);
  assert.equal(uk.incVatGbp, 72);
  assert.equal(uk.chargeMinor, 7200);
});

test("carrier tiers 1-5 / 6-15 / 16+ and extra region +50%", () => {
  assert.equal(quoteCarrier({ vehicleCount: 1, regions: ["uk-eu"] }).perVehicleGbp, 29);
  assert.equal(quoteCarrier({ vehicleCount: 5, regions: ["uk-eu"] }).exVatGbp, 145);
  assert.equal(quoteCarrier({ vehicleCount: 6, regions: ["uk-eu"] }).perVehicleGbp, 24);
  assert.equal(quoteCarrier({ vehicleCount: 15, regions: ["uk-eu"] }).tierRateGbp, 24);
  assert.equal(quoteCarrier({ vehicleCount: 16, regions: ["uk-eu"] }).perVehicleGbp, 19);
  const two = quoteCarrier({ vehicleCount: 2, regions: ["uk-eu", "us"] });
  assert.equal(two.extraRegions, 1);
  assert.equal(two.perVehicleGbp, 43.5);
  assert.equal(two.exVatGbp, 87);
});

test("all 4 regions use the £49 Global Pass", () => {
  const pass = quoteCarrier({ vehicleCount: 3, regions: ["uk-eu", "us", "asia", "au"] });
  assert.equal(pass.globalPass, true);
  assert.equal(pass.perVehicleGbp, 49);
  assert.equal(pass.exVatGbp, 147);
  const toggled = quoteCarrier({ vehicleCount: 1, regions: ["uk-eu"], globalPass: true, ukVat: true });
  assert.equal(toggled.exVatGbp, 49);
  assert.equal(toggled.incVatGbp, 58.8);
});

test("forwarder packs 10/25/100/500 and UK VAT", () => {
  assert.equal(quoteForwarder({ pack: 10 }).exVatGbp, 25);
  assert.equal(quoteForwarder({ pack: 25 }).exVatGbp, 50);
  assert.equal(quoteForwarder({ pack: 100 }).exVatGbp, 150);
  assert.equal(quoteForwarder({ pack: 500 }).exVatGbp, 500);
  const vat = quoteForwarder({ pack: 10, ukVat: true });
  assert.equal(vat.vatGbp, 5);
  assert.equal(vat.incVatGbp, 30);
  assert.deepEqual(applyUkVat(60, true), { exVatGbp: 60, vatGbp: 12, incVatGbp: 72, ukVat: true });
});
