import { applyDriverPing, validateDriverPing } from "@/lib/exchange/driverPing.js";
import { trackingCopyForMilestone } from "@/lib/exchange/milestones.js";

export const config = { api: { bodyParser: { sizeLimit: "32kb" } } };

const pings = [];
const latestByTransport = new Map();

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    const transportId = String(req.query.transportId || "");
    const latest = transportId ? latestByTransport.get(transportId) || null : [...latestByTransport.values()];
    return res.status(200).json({ ok: true, latest, count: pings.length, demo: true });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const check = validateDriverPing(body);
  if (!check.ok) return res.status(422).json({ error: "Invalid driver ping", errors: check.errors });
  const previous = latestByTransport.get(check.ping.transportId) || {
    id: check.ping.transportId,
    lat: check.ping.lat,
    lon: check.ping.lon,
  };
  const transport = applyDriverPing(previous, check.ping);
  if (check.ping.status) {
    const copy = trackingCopyForMilestone(check.ping.status);
    transport.nextOp = copy.nextOp;
    transport.orderStatus = copy.orderStatus;
  }
  latestByTransport.set(check.ping.transportId, transport);
  pings.push(check.ping);
  if (pings.length > 500) pings.shift();
  return res.status(200).json({ ok: true, ping: check.ping, transport, demo: true });
}
