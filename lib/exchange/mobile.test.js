import test from "node:test";
import assert from "node:assert/strict";
import {
  DRIVER_MILESTONES,
  nextMilestone,
  normalizeMilestone,
  transitionMilestone,
  trackingCopyForMilestone,
} from "./milestones.js";
import { applyDriverPing, validateDriverPing } from "./driverPing.js";
import { DEFAULT_PUSH_PREFS, shouldNotify, validatePushRegistration } from "./pushRegister.js";
import {
  APP_BUNDLE_ID,
  IOS_BUNDLE_ID,
  ANDROID_APPLICATION_ID,
  isMobileViewport,
  parseDeepLink,
  regionSwitcherOptions,
  resolveAppMode,
  resolveMobileStartUrl,
  tabsForMode,
} from "./mobile.js";
import { seedWorkspace } from "./seed.js";

test("driver milestones advance one step and reject skips", () => {
  assert.deepEqual(DRIVER_MILESTONES, [
    "assigned",
    "en_route",
    "arrived_collection",
    "loaded",
    "arrived_delivery",
    "pod_completed",
  ]);
  assert.equal(normalizeMilestone("in-transit"), "loaded");
  assert.equal(nextMilestone("assigned"), "en_route");
  const arrived = transitionMilestone("assigned");
  assert.equal(arrived.ok, true);
  assert.equal(arrived.to, "en_route");
  const skip = transitionMilestone("assigned", "delivered");
  assert.equal(skip.ok, false);
  const loaded = transitionMilestone("arrived_collection", "Loaded");
  assert.equal(loaded.to, "loaded");
  const done = transitionMilestone("pod_completed");
  assert.equal(done.ok, false);
  assert.equal(trackingCopyForMilestone("loaded").orderStatus, "loaded");
});

test("GPS ping validation accepts a live driver fix and rejects bad coordinates", () => {
  const ok = validateDriverPing({
    transportId: "TR-1",
    lat: 50.1,
    lon: 14.4,
    accuracy: 12,
    status: "loaded",
    region: "uk-eu",
    eta: "2027-01-08T16:40:00Z",
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.ping.lat, 50.1);
  const bad = validateDriverPing({ transportId: "TR-1", lat: 120, lon: 14.4, region: "mars" });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.length >= 2);
  const merged = applyDriverPing({ id: "TR-1", lat: 0, lon: 0 }, ok.ping);
  assert.equal(merged.lat, 50.1);
  assert.equal(merged.status, "loaded");
});

test("push registration stores device tokens and honours notification prefs", () => {
  const ok = validatePushRegistration({
    token: "abcd1234token",
    platform: "ios",
    prefs: { matchingLoads: false, deliveryAlerts: true },
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.registration.prefs.matchingLoads, false);
  assert.equal(ok.registration.prefs.counterOffers, true);
  const bad = validatePushRegistration({ token: "short", platform: "sms" });
  assert.equal(bad.ok, false);
  assert.equal(shouldNotify("matching_load", ok.registration.prefs), false);
  assert.equal(shouldNotify("delivery", DEFAULT_PUSH_PREFS), true);
});

test("mobile and region helpers keep dispatcher and driver tabs distinct", () => {
  assert.equal(APP_BUNDLE_ID, "com.silverlady.haulsmart");
  assert.equal(IOS_BUNDLE_ID, "app.haulsmart.ios");
  assert.equal(ANDROID_APPLICATION_ID, "com.silverlady.haulsmart");
  assert.equal(resolveAppMode("driver"), "driver");
  assert.equal(resolveAppMode("nope"), "dispatcher");
  assert.equal(isMobileViewport(390), true);
  assert.equal(isMobileViewport(1280), false);
  assert.equal(tabsForMode("driver")[0][0], "driver-loads");
  assert.equal(tabsForMode("dispatcher")[1][0], "loads");
  assert.equal(regionSwitcherOptions().map((row) => row.id).join(","), "uk-eu,us,asia,au");
  assert.equal(resolveMobileStartUrl(""), "https://www.haulsmart-europe.com/exchange/");
  assert.equal(resolveMobileStartUrl("http://localhost:3000/exchange/"), "http://localhost:3000/exchange/");
  const deep = parseDeepLink("haulsmart://exchange/tracking/?region=us");
  assert.equal(deep.path, "/exchange/tracking/");
  assert.equal(deep.region, "us");
  const seed = seedWorkspace("uk-eu");
  assert.ok(seed.assignments[0].stops.length >= 2);
  assert.equal(seed.assignments[0].status, "loaded");
});
