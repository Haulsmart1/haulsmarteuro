import test from "node:test";
import assert from "node:assert/strict";
import opsHandler from "../pages/api/ops/[action].js";
import loadsHandler from "../pages/api/v1/tms/loads.js";
import fleetHandler from "../pages/api/v1/tms/fleet.js";
import assignmentsHandler from "../pages/api/v1/tms/assignments.js";
import milestonesHandler from "../pages/api/v1/tms/milestones.js";
import epodHandler from "../pages/api/v1/tms/epod.js";
import invoicesHandler from "../pages/api/v1/accounting/invoices/index.js";
import invoiceHandler from "../pages/api/v1/accounting/invoices/[id].js";
import syncHandler from "../pages/api/v1/accounting/invoices/[id]/sync.js";
import { resetOpsMemory } from "../lib/ops/store.js";
import { signWebhookPayload, verifyWebhookSignature } from "../lib/ops/webhooks.js";

const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function mockRes() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
    send(payload) { this.body = payload; return this; },
  };
}

async function createKey(scopes) {
  const res = mockRes();
  await opsHandler({ method: "POST", query: { action: "keys-create" }, headers: {}, body: { name: "Test", scopes } }, res);
  return res.body.raw;
}

test("TMS API rejects missing keys and honours scopes", async () => {
  resetOpsMemory();
  const denied = mockRes();
  await loadsHandler({ method: "GET", query: {}, headers: {} }, denied);
  assert.equal(denied.statusCode, 401);

  const readKey = await createKey(["tms:read"]);
  const listed = mockRes();
  await loadsHandler({ method: "GET", query: {}, headers: { authorization: `Bearer ${readKey}` } }, listed);
  assert.equal(listed.statusCode, 200);
  assert.ok(listed.body.loads.length >= 1);

  const writeDenied = mockRes();
  await loadsHandler({ method: "POST", query: {}, headers: { authorization: `Bearer ${readKey}` }, body: { id: "L-NEW" } }, writeDenied);
  assert.equal(writeDenied.statusCode, 403);
});

test("TMS fleet, assignment, milestone and ePOD endpoints complete a job", async () => {
  resetOpsMemory();
  const key = await createKey(["tms:read", "tms:write", "accounting:read", "accounting:write"]);
  const headers = { authorization: `Bearer ${key}` };

  const fleet = mockRes();
  fleetHandler({ method: "GET", query: {}, headers }, fleet);
  assert.equal(fleet.statusCode, 200);
  assert.ok(fleet.body.vehicles.length >= 1);

  const assigned = mockRes();
  await assignmentsHandler({
    method: "POST",
    query: {},
    headers,
    body: { orderId: "ORD-1001", loadId: fleet.body.assignments[0].loadId, vehicleId: "FV-1", driverId: "DR-1" },
  }, assigned);
  assert.equal(assigned.statusCode, 200);

  for (let step = 0; step < 4; step += 1) {
    const advanced = mockRes();
    await milestonesHandler({ method: "POST", query: {}, headers, body: { loadId: assigned.body.assignment.loadId } }, advanced);
    assert.equal(advanced.statusCode, 200);
  }

  const epod = mockRes();
  await epodHandler({
    method: "POST",
    query: {},
    headers,
    body: {
      orderId: "ORD-1001",
      loadId: assigned.body.assignment.loadId,
      status: "arrived_delivery",
      recipientName: "Dock clerk",
      signatureDataUrl: PIXEL,
      photos: [{ filename: "pod.jpg", dataUrl: PIXEL }],
    },
  }, epod);
  assert.equal(epod.statusCode, 200);
  assert.equal(epod.body.invoice.taxRate, 0.2);

  const proofs = mockRes();
  epodHandler({ method: "GET", query: { loadId: assigned.body.assignment.loadId }, headers }, proofs);
  assert.equal(proofs.body.epods.length, 1);

  const invoices = mockRes();
  invoicesHandler({ method: "GET", query: {}, headers }, invoices);
  assert.equal(invoices.body.invoices.length, 1);

  const csv = mockRes();
  invoicesHandler({ method: "GET", query: { format: "csv" }, headers }, csv);
  assert.match(String(csv.body), /invoice_id/);

  const one = mockRes();
  invoiceHandler({ method: "GET", query: { id: invoices.body.invoices[0].id }, headers }, one);
  assert.equal(one.body.invoice.id, invoices.body.invoices[0].id);

  const synced = mockRes();
  await syncHandler({ method: "POST", query: { id: invoices.body.invoices[0].id }, headers, body: { target: "debbie" } }, synced);
  assert.equal(synced.body.invoice.sync.target, "debbie");
});

test("webhook test ping signs payloads and records a delivery log", async () => {
  resetOpsMemory();
  const created = mockRes();
  await opsHandler({
    method: "POST",
    query: { action: "webhooks-create" },
    headers: {},
    body: { url: "https://example.test/hooks/haulsmart", events: ["load.milestone"] },
  }, created);
  assert.equal(created.statusCode, 200);
  const ping = mockRes();
  await opsHandler({ method: "POST", query: { action: "webhooks-test" }, headers: {}, body: { id: created.body.webhook.id } }, ping);
  assert.equal(ping.statusCode, 200);
  assert.equal(verifyWebhookSignature(created.body.webhook.secret, ping.body.event, ping.body.timestamp, ping.body.signature), true);
  const signed = signWebhookPayload(created.body.webhook.secret, ping.body.event, ping.body.timestamp);
  assert.equal(signed.signature, ping.body.signature);
});

test("revoked API keys cannot read TMS loads", async () => {
  resetOpsMemory();
  const created = mockRes();
  await opsHandler({ method: "POST", query: { action: "keys-create" }, headers: {}, body: { scopes: ["tms:read"] } }, created);
  const listed = mockRes();
  await opsHandler({ method: "POST", query: { action: "keys" }, headers: {}, body: {} }, listed);
  const revoke = mockRes();
  await opsHandler({ method: "POST", query: { action: "keys-revoke" }, headers: {}, body: { id: listed.body.keys[0].id } }, revoke);
  const denied = mockRes();
  await loadsHandler({ method: "GET", query: {}, headers: { authorization: `Bearer ${created.body.raw}` } }, denied);
  assert.equal(denied.statusCode, 401);
});
