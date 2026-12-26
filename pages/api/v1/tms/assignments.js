import { methodNotAllowed, readBody, requireApiScope } from "../../../../lib/ops/http.js";
import { assignCompanyJob, setVehicleDrivers } from "../../../../lib/ops/store.js";
import { emitCompanyEvent } from "../../../../lib/ops/store.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return methodNotAllowed(res, "POST");
  const auth = requireApiScope(req, res, "tms:write");
  if (!auth) return;
  const body = readBody(req);
  if (body.vehicleId && Array.isArray(body.driverIds)) {
    const linked = setVehicleDrivers(auth.company.id, body);
    if (!linked.ok) return res.status(422).json({ error: linked.errors.join(" "), errors: linked.errors, demo: true });
    return res.status(200).json({ ok: true, links: linked.links, demo: true });
  }
  const result = assignCompanyJob(auth.company.id, body);
  if (!result.ok) return res.status(422).json({ error: (result.errors || [result.error]).join(" "), errors: result.errors, demo: true });
  await emitCompanyEvent(auth.company.id, "load.assigned", { assignment: result.assignment });
  return res.status(200).json({ ok: true, assignment: result.assignment, demo: true });
}
