import { validatePushRegistration } from "@/lib/exchange/pushRegister.js";

export const config = { api: { bodyParser: { sizeLimit: "32kb" } } };

const registrations = new Map();

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    return res.status(200).json({ ok: true, count: registrations.size, demo: true });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const check = validatePushRegistration(body);
  if (!check.ok) return res.status(422).json({ error: "Invalid push registration", errors: check.errors });
  registrations.set(check.registration.token, check.registration);
  return res.status(200).json({
    ok: true,
    registration: {
      platform: check.registration.platform,
      prefs: check.registration.prefs,
      registeredAt: check.registration.registeredAt,
    },
    demo: true,
  });
}
