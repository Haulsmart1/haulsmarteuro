import { methodNotAllowed, readBody, requireApiScope } from "../../../../lib/ops/http.js";
import { emitCompanyEvent, pushLoad } from "../../../../lib/ops/store.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    const auth = requireApiScope(req, res, "tms:read");
    if (!auth) return;
    return res.status(200).json({ ok: true, loads: auth.company.loads, region: auth.company.region, demo: true });
  }
  if (req.method === "POST") {
    const auth = requireApiScope(req, res, "tms:write");
    if (!auth) return;
    const body = readBody(req);
    const load = pushLoad(auth.company.id, body.load || body);
    await emitCompanyEvent(auth.company.id, "load.accepted", { loadId: load.id, status: load.status });
    return res.status(200).json({ ok: true, load, demo: true });
  }
  return methodNotAllowed(res, "GET, POST");
}
