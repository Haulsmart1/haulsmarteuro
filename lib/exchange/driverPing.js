import { isRegionId } from "./regions.js";
import { DRIVER_MILESTONES, normalizeMilestone } from "./milestones.js";

const MAX_ACCURACY_M = 5000;

/**
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 */
function inRange(value, min, max) {
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max;
}

/**
 * Validate a live GPS / status ping from Driver Mode.
 * @param {Record<string, unknown>} body
 */
export function validateDriverPing(body = {}) {
  const errors = [];
  const transportId = String(body.transportId || body.transport_id || "").trim();
  if (!transportId) errors.push("transportId is required.");
  if (!inRange(body.lat, -90, 90)) errors.push("lat must be a number between -90 and 90.");
  if (!inRange(body.lon, -180, 180)) errors.push("lon must be a number between -180 and 180.");

  const region = body.region == null || body.region === "" ? "uk-eu" : String(body.region);
  if (!isRegionId(region)) errors.push("region must be uk-eu, us, asia or au.");

  let accuracyM = null;
  if (body.accuracy != null && body.accuracy !== "") {
    if (!inRange(body.accuracy, 0, MAX_ACCURACY_M)) errors.push("accuracy must be between 0 and 5000 metres.");
    else accuracyM = Number(body.accuracy);
  }

  let heading = null;
  if (body.heading != null && body.heading !== "") {
    if (!inRange(body.heading, 0, 360)) errors.push("heading must be between 0 and 360.");
    else heading = Number(body.heading);
  }

  let speedMps = null;
  if (body.speed != null && body.speed !== "") {
    if (!inRange(body.speed, 0, 70)) errors.push("speed must be between 0 and 70 m/s.");
    else speedMps = Number(body.speed);
  }

  let status = "";
  if (body.status) {
    status = normalizeMilestone(String(body.status));
    if (!status || !DRIVER_MILESTONES.includes(status)) errors.push("status must be a driver milestone.");
  }

  let eta = "";
  if (body.eta) {
    const parsed = new Date(String(body.eta));
    if (Number.isNaN(parsed.getTime())) errors.push("eta must be an ISO timestamp.");
    else eta = parsed.toISOString();
  }

  const recordedAt = body.recordedAt ? new Date(String(body.recordedAt)) : new Date();
  if (Number.isNaN(recordedAt.getTime())) errors.push("recordedAt must be an ISO timestamp.");

  return {
    ok: errors.length === 0,
    errors,
    ping: errors.length
      ? null
      : {
          transportId,
          orderId: String(body.orderId || body.order_id || "").trim(),
          loadId: String(body.loadId || body.load_id || "").trim(),
          driver: String(body.driver || "").trim(),
          region,
          lat: Number(body.lat),
          lon: Number(body.lon),
          accuracyM,
          heading,
          speedMps,
          status: status || "",
          eta,
          recordedAt: recordedAt.toISOString(),
        },
  };
}

/**
 * Merge a validated ping onto a transport record.
 * @param {object} transport
 * @param {NonNullable<ReturnType<typeof validateDriverPing>["ping"]>} ping
 */
export function applyDriverPing(transport, ping) {
  return {
    ...transport,
    lat: ping.lat,
    lon: ping.lon,
    eta: ping.eta || transport.eta,
    status: ping.status || transport.status,
    lastPingAt: ping.recordedAt,
    accuracyM: ping.accuracyM,
  };
}
