import { methodNotAllowed, requireApiScope } from "../../../../../lib/ops/http.js";
import { getCompanyInvoice } from "../../../../../lib/ops/store.js";
import { invoiceToCsv } from "../../../../../lib/ops/invoices.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return methodNotAllowed(res, "GET");
  const auth = requireApiScope(req, res, "accounting:read");
  if (!auth) return;
  const invoice = getCompanyInvoice(auth.company.id, String(req.query.id || ""));
  if (!invoice) return res.status(404).json({ error: "Invoice not found", demo: true });
  if (String(req.query.format || "").toLowerCase() === "csv") {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    return res.status(200).send(invoiceToCsv([invoice]));
  }
  return res.status(200).json({ ok: true, invoice, demo: true });
}
