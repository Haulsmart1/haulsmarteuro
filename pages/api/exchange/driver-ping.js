import { applyDriverPing, validateDriverPing } from "../../../lib/exchange/driverPing.js";
import { trackingCopyForMilestone } from "../../../lib/exchange/milestones.js";
import { resolveBillingUser } from "../../../lib/billing/identity.js";
import { latestDriverPing, saveDriverPing } from "../../../lib/exchange/repository.js";

export const config = { api: { bodyParser: { sizeLimit: "32kb" } } };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const user = await resolveBillingUser(req);
  if (!user) return res.status(401).json({ error: "Sign in before sending or reading driver location.", code: "AUTH_REQUIRED" });

  if (req.method === "GET") {
    const transportId = String(req.query?.transportId || "");
    const latest = await latestDriverPing(transportId, user.id);
    return res.status(200).json({ ok: true, latest, demo: false });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const check = validateDriverPing(body);
  if (!check.ok) return res.status(422).json({ error: "Invalid driver ping", errors: check.errors });
  const previous = (await latestDriverPing(check.ping.transportId, user.id)) || {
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
  const ping = await saveDriverPing(check.ping, user.id);
  return res.status(200).json({ ok: true, ping, transport, demo: false });
}
