import { methodNotAllowed, readBody, requireApiScope } from "../../../../lib/ops/http.js";
import { epodCertificate } from "../../../../lib/ops/epod.js";
import { completeCompanyEpod, emitCompanyEvent } from "../../../../lib/ops/store.js";

export const config = { api: { bodyParser: { sizeLimit: "8mb" } } };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    const auth = requireApiScope(req, res, "tms:read");
    if (!auth) return;
    const jobId = String(req.query.jobId || req.query.orderId || req.query.loadId || req.query.id || "");
    const rows = jobId
      ? auth.company.epods.filter((row) => row.id === jobId || row.orderId === jobId || row.loadId === jobId || row.jobId === jobId)
      : auth.company.epods;
    return res.status(200).json({
      ok: true,
      epods: rows.map((row) => ({ ...row, certificate: epodCertificate(row) })),
      demo: true,
    });
  }
  if (req.method === "POST") {
    const auth = requireApiScope(req, res, "tms:write");
    if (!auth) return;
    const result = completeCompanyEpod(auth.company.id, readBody(req));
    if (!result.ok) return res.status(422).json({ error: (result.errors || [result.error]).join(" "), errors: result.errors, demo: true });
    await emitCompanyEvent(auth.company.id, "load.epod_completed", { epod: result.epod, invoiceId: result.invoice?.id });
    if (result.invoice) await emitCompanyEvent(auth.company.id, "invoice.ready", { invoice: result.invoice });
    return res.status(200).json({ ok: true, epod: result.epod, invoice: result.invoice, demo: true });
  }
  return methodNotAllowed(res, "GET, POST");
}
