import { methodNotAllowed, readBody, requireApiScope } from "../../../../lib/ops/http.js";
import { advanceCompanyMilestone, emitCompanyEvent } from "../../../../lib/ops/store.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return methodNotAllowed(res, "POST");
  const auth = requireApiScope(req, res, "tms:write");
  if (!auth) return;
  const result = advanceCompanyMilestone(auth.company.id, readBody(req));
  if (!result.ok) return res.status(422).json({ error: result.error, demo: true });
  await emitCompanyEvent(auth.company.id, "load.milestone", { assignment: result.assignment, milestone: result.milestone });
  return res.status(200).json({ ok: true, assignment: result.assignment, milestone: result.milestone, demo: true });
}
