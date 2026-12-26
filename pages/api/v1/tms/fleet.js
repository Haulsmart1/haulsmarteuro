import { methodNotAllowed, requireApiScope } from "../../../../lib/ops/http.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return methodNotAllowed(res, "GET");
  const auth = requireApiScope(req, res, "tms:read");
  if (!auth) return;
  return res.status(200).json({
    ok: true,
    vehicles: auth.company.vehicles,
    drivers: auth.company.drivers,
    vehicleDriverLinks: auth.company.vehicleDriverLinks,
    assignments: auth.company.assignments,
    demo: true,
  });
}
