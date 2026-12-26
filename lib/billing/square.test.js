import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_WEBHOOK_NOTIFICATION_URL,
  readSquareConfig,
  signSquareWebhook,
  verifySquareWebhookSignature,
} from "./square.js";

test("missing Square env vars leave billing unconfigured", () => {
  const config = readSquareConfig({});
  assert.equal(config.billingConfigured, false);
  assert.equal(config.checkoutConfigured, false);
  assert.equal(config.webhookConfigured, false);
});

test("Square webhook HMAC accepts a valid signature and rejects an invalid one", () => {
  const rawBody = JSON.stringify({ event_id: "evt_1", type: "payment.updated" });
  const key = "webhook-signature-key";
  const signature = signSquareWebhook(DEFAULT_WEBHOOK_NOTIFICATION_URL, rawBody, key);
  assert.equal(verifySquareWebhookSignature({
    rawBody,
    signatureHeader: signature,
    signatureKey: key,
    notificationUrl: DEFAULT_WEBHOOK_NOTIFICATION_URL,
  }), true);
  assert.equal(verifySquareWebhookSignature({
    rawBody,
    signatureHeader: "not-a-valid-signature-value-000000000000=",
    signatureKey: key,
    notificationUrl: DEFAULT_WEBHOOK_NOTIFICATION_URL,
  }), false);
  assert.equal(verifySquareWebhookSignature({
    rawBody: `${rawBody} `,
    signatureHeader: signature,
    signatureKey: key,
    notificationUrl: DEFAULT_WEBHOOK_NOTIFICATION_URL,
  }), false);
});
