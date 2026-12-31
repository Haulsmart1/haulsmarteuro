import { validatePushRegistration } from "../../../lib/exchange/pushRegister.js";
import { resolveBillingUser } from "../../../lib/billing/identity.js";
import { savePushRegistration } from "../../../lib/exchange/repository.js";

export const config = { api: { bodyParser: { sizeLimit: "32kb" } } };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const user = await resolveBillingUser(req);
  if (!user) return res.status(401).json({ error: "Sign in before registering for notifications.", code: "AUTH_REQUIRED" });

  if (req.method === "GET") {
    return res.status(200).json({ ok: true, demo: false });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const check = validatePushRegistration(body);
  if (!check.ok) return res.status(422).json({ error: "Invalid push registration", errors: check.errors });
  const registration = await savePushRegistration(check.registration, user.id);
  return res.status(200).json({
    ok: true,
    registration: {
      platform: registration.platform,
      prefs: registration.prefs,
      registeredAt: registration.registeredAt,
    },
    demo: false,
  });
}
