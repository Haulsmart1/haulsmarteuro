import { methodNotAllowed, readBody, requireApiScope } from "../../../../../../lib/ops/http.js";
import { emitCompanyEvent, syncCompanyInvoice } from "../../../../../../lib/ops/store.js";
import { INVOICE_SYNC_TARGETS } from "../../../../../../lib/ops/invoices.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return methodNotAllowed(res, "POST");
  const auth = requireApiScope(req, res, "accounting:write");
  if (!auth) return;
  const body = readBody(req);
  const target = INVOICE_SYNC_TARGETS.includes(body.target) ? body.target : "custom";
  const invoice = syncCompanyInvoice(auth.company.id, String(req.query.id || ""), target);
  if (!invoice) return res.status(404).json({ error: "Invoice not found", demo: true });
  await emitCompanyEvent(auth.company.id, "invoice.ready", { invoiceId: invoice.id, target });
  return res.status(200).json({ ok: true, invoice, demo: true });
}
