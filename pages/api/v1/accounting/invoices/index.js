import { methodNotAllowed, requireApiScope } from "../../../../../lib/ops/http.js";
import { invoiceToCsv } from "../../../../../lib/ops/invoices.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return methodNotAllowed(res, "GET");
  const auth = requireApiScope(req, res, "accounting:read");
  if (!auth) return;
  const invoices = auth.company.invoices;
  if (String(req.query.format || "").toLowerCase() === "csv") {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=haulsmart-invoices.csv");
    return res.status(200).send(invoiceToCsv(invoices));
  }
  return res.status(200).json({ ok: true, invoices, demo: true });
}
