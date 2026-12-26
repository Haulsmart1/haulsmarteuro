import test from "node:test";
import assert from "node:assert/strict";
import { evaluatePaywall } from "./paywall.js";
import { deductForwarderLoadCredit, resetBillingMemory, seedAccount } from "./store.js";

test("unpaid onboarding is blocked with ONBOARDING_REQUIRED", () => {
  const result = evaluatePaywall({
    account: { onboarding_paid: false, role: "carrier" },
    action: "list-loads",
    region: "uk-eu",
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 402);
  assert.equal(result.code, "ONBOARDING_REQUIRED");
});

test("carrier without an active regional subscription is blocked", () => {
  const result = evaluatePaywall({
    account: {
      onboarding_paid: true,
      role: "carrier",
      subscribed_regions: ["uk-eu"],
      carrier_paid_until: "2020-01-01T00:00:00.000Z",
    },
    action: "counter-offer",
    region: "uk-eu",
  });
  assert.equal(result.code, "REGION_SUBSCRIPTION_REQUIRED");
  const otherRegion = evaluatePaywall({
    account: {
      onboarding_paid: true,
      role: "carrier",
      subscribed_regions: ["uk-eu"],
      carrier_paid_until: "2099-01-01T00:00:00.000Z",
    },
    action: "list-loads",
    region: "us",
  });
  assert.equal(otherRegion.code, "REGION_SUBSCRIPTION_REQUIRED");
});

test("forwarder with 0 credits cannot post or view boards", () => {
  const result = evaluatePaywall({
    account: { onboarding_paid: true, role: "forwarder", load_credits: 0 },
    action: "post-load",
    region: "uk-eu",
  });
  assert.equal(result.code, "INSUFFICIENT_LOAD_CREDITS");
});

test("atomic credit deduction removes one forwarder credit", async () => {
  resetBillingMemory();
  await seedAccount("fwd-1", { onboarding_paid: true, role: "forwarder", load_credits: 2 });
  const first = await deductForwarderLoadCredit("fwd-1");
  const second = await deductForwarderLoadCredit("fwd-1");
  const third = await deductForwarderLoadCredit("fwd-1");
  assert.equal(first.ok, true);
  assert.equal(first.load_credits, 1);
  assert.equal(second.load_credits, 0);
  assert.equal(third.ok, false);
});
