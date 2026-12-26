import test from "node:test";
import assert from "node:assert/strict";
import { assignDriversToVehicle, assignJobResources, evaluateJobAssignment, validateDriver, validateVehicle } from "./fleet.js";
import { completeEpod, normalizeEpodLocation, validateEpod } from "./epod.js";
import { generateApiKey, hashApiKey, keyHasScope, verifyApiKey } from "./apiKeys.js";
import { signWebhookPayload, verifyWebhookSignature } from "./webhooks.js";
import { buildInvoiceDraft, invoiceToCsv } from "./invoices.js";
import { seedWorkspace } from "../exchange/seed.js";

const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

test("vehicle and driver records validate required fleet fields", () => {
  const vehicle = validateVehicle({ registration: "WX 4821K", bodyType: "curtainsider", propulsion: "hvo", region: "uk-eu" });
  assert.equal(vehicle.ok, true);
  assert.equal(vehicle.vehicle.greenFleet, true);
  const driver = validateDriver({ fullName: "A. Novak", phone: "07000", licenceNumber: "HGV-1", adrClasses: "3,9", region: "uk-eu" });
  assert.equal(driver.ok, true);
  assert.deepEqual(driver.driver.adrClasses, ["3", "9"]);
});

test("vehicle-driver assignment keeps one primary driver", () => {
  const result = assignDriversToVehicle([], { vehicleId: "FV-1", driverIds: ["DR-1", "DR-2"], primaryDriverId: "DR-2" });
  assert.equal(result.ok, true);
  assert.equal(result.links.filter((row) => row.primary).length, 1);
  assert.equal(result.primaryDriverId, "DR-2");
});

test("job assignment checks equipment and ADR qualifications", () => {
  const seed = seedWorkspace("uk-eu");
  const load = seed.loads.find((row) => row.adr) || seed.loads[0];
  const vehicle = seed.fleetVehicles[0];
  const driver = { ...seed.drivers[0], adrClasses: [], operatorLicence: true, internationalLicence: true };
  const blocked = evaluateJobAssignment({ load, vehicle, driver });
  assert.equal(blocked.ok, false);
  const allowed = evaluateJobAssignment({ load: { ...load, adr: false, adrClass: "" }, vehicle, driver: seed.drivers[0] });
  assert.equal(allowed.ok, true);
  const assigned = assignJobResources(seed, { orderId: "ORD-1001", loadId: seed.loads[0].id, vehicleId: "FV-1", driverId: "DR-1" });
  assert.equal(assigned.ok, true);
  assert.equal(assigned.assignment.vehicleReg, vehicle.registration);
});

test("ePOD completion stores signature, photo, GPS fallback and UTC timestamp", () => {
  const missingGps = normalizeEpodLocation(null);
  assert.equal(missingGps.available, false);
  const invalid = validateEpod({ recipientName: "" }, { status: "arrived_delivery" });
  assert.equal(invalid.ok, false);
  const done = completeEpod(
    { id: "ORD-1001", orderId: "ORD-1001", loadId: "L-ITPL", status: "arrived_delivery", documents: ["POD pending"] },
    {
      recipientName: "Warehouse lead",
      signatureDataUrl: PIXEL,
      photos: [{ filename: "dock.jpg", dataUrl: PIXEL }],
      notes: "Left at bay 4",
      location: null,
    },
  );
  assert.equal(done.ok, true);
  assert.equal(done.job.status, "pod_completed");
  assert.equal(done.epod.location.available, false);
  assert.match(done.epod.capturedAt, /Z$/);
});

test("API keys hash the secret and enforce scopes", () => {
  const created = generateApiKey({ name: "TMS", scopes: ["tms:read"] });
  assert.equal(created.record.hash, hashApiKey(created.raw));
  assert.equal(created.record.hash.includes(created.raw), false);
  assert.ok(verifyApiKey(created.raw, [created.record]));
  assert.equal(keyHasScope(created.record, "tms:read"), true);
  assert.equal(keyHasScope(created.record, "accounting:write"), false);
});

test("HMAC webhook signatures verify and reject tampering", () => {
  const payload = { type: "load.accepted", id: "evt-1" };
  const signed = signWebhookPayload("whsec_test", payload, "2026-12-26T20:00:00.000Z");
  assert.equal(verifyWebhookSignature("whsec_test", payload, "2026-12-26T20:00:00.000Z", signed.signature), true);
  assert.equal(verifyWebhookSignature("whsec_test", { type: "tampered" }, "2026-12-26T20:00:00.000Z", signed.signature), false);
});

test("invoice drafts itemise haulage, fuel surcharge, extras, VAT and ePOD", () => {
  const seed = seedWorkspace("uk-eu");
  const load = seed.loads[0];
  const invoice = buildInvoiceDraft({
    order: { id: "ORD-1001", loadId: load.id, price: load.price, currency: load.currency, rateInclusions: { allInclusive: true } },
    load,
    epod: { id: "epod-1" },
    region: "uk-eu",
  });
  assert.equal(invoice.lines.find((line) => line.code === "base_haulage").amount, load.baseRate);
  assert.equal(invoice.lines.find((line) => line.code === "fuel_surcharge").amount, load.fuelSurchargeAmount);
  assert.equal(invoice.taxRate, 0.2);
  assert.ok(invoice.totals.tax > 0);
  assert.equal(invoice.epodId, "epod-1");
  assert.match(invoiceToCsv([invoice]), /base_haulage/);
});
