import { getRegion } from "../exchange/regions.js";
import { round } from "../exchange/units.js";
import { normalizeRateInclusions } from "../exchange/rateInclusions.js";

export const INVOICE_SYNC_TARGETS = ["debbie", "xero", "quickbooks", "sage", "custom"];

function money(value) {
  const n = Number(value);
  return Number.isFinite(n) ? round(n, 2) : 0;
}

function extraAmount(order, load, key, fallback = 0) {
  const extras = order?.extras || load?.extras || {};
  if (extras[key] != null) return money(extras[key]);
  if (order?.[key] != null) return money(order[key]);
  if (load?.[key] != null) return money(load[key]);
  return money(fallback);
}

/**
 * Build a structured invoice draft from a POD-completed job.
 * @param {{ id?: string, order?: object, load?: object, epod?: object, region?: string }} [input]
 */
export function buildInvoiceDraft(input = {}) {
  const order = input.order || {};
  const load = input.load || {};
  const epod = input.epod || order.epod || {};
  const region = getRegion(input.region || order.region || load.region);
  const inclusions = normalizeRateInclusions(order.rateInclusions || load.rateInclusions || {});
  const currency = order.currency || load.currency || region.defaultCurrency;
  const baseHaulage = money(order.baseRate ?? load.baseRate ?? Math.max(0, money(order.price || load.price) - money(load.fuelSurchargeAmount)));
  const fuelSurcharge = money(order.fuelSurchargeAmount ?? load.fuelSurchargeAmount ?? 0);
  const extras = [
    { code: "tolls", label: "Tolls / bridges / tunnels", included: inclusions.tollsIncluded || inclusions.allInclusive, amount: extraAmount(order, load, "tollsAmount") },
    { code: "ferries", label: "Ferries / sea crossings", included: inclusions.ferriesIncluded || inclusions.allInclusive, amount: extraAmount(order, load, "ferriesAmount") },
    { code: "customs_port", label: "Port / customs / terminal", included: inclusions.customsPortIncluded || inclusions.allInclusive, amount: extraAmount(order, load, "customsPortAmount") },
    { code: "waiting_time", label: "Waiting time / demurrage", included: inclusions.waitingTimeIncluded || inclusions.allInclusive, amount: extraAmount(order, load, "waitingTimeAmount") },
  ];
  const extrasTotal = extras.reduce((sum, row) => sum + (row.included ? 0 : row.amount), 0);
  const net = money(baseHaulage + fuelSurcharge + extrasTotal);
  const taxRate = Number(region.taxRate) || 0;
  const taxAmount = money(net * taxRate);
  const gross = money(net + taxAmount);
  const jobReference = order.loadId || load.id || order.id;
  const epodRef = epod.id || order.epodId || "";
  const invoice = {
    id: input.id || `INV-${jobReference || Date.now().toString(36)}`,
    status: "draft",
    region: region.id,
    currency,
    jobReference,
    orderId: order.id || "",
    loadId: load.id || order.loadId || "",
    epodId: epodRef,
    epodUrl: epodRef ? `/exchange/orders/?epod=${encodeURIComponent(epodRef)}` : "",
    issuedAt: new Date().toISOString(),
    taxLabel: region.taxLabel,
    taxRate,
    lines: [
      { code: "base_haulage", label: "Base Haulage Rate", amount: baseHaulage, currency },
      { code: "fuel_surcharge", label: "Regional Fuel Surcharge", amount: fuelSurcharge, currency },
      ...extras.map((row) => ({
        code: row.code,
        label: row.label,
        amount: row.included ? 0 : row.amount,
        included: row.included,
        currency,
        note: row.included ? "Included in carrier rate" : "Carrier extra",
      })),
      { code: "tax", label: region.id === "uk-eu" ? "UK VAT 20%" : region.taxLabel, amount: taxAmount, currency, taxRate },
    ],
    totals: { net, tax: taxAmount, gross, currency },
    sync: { status: "pending", target: "", syncedAt: "" },
    inclusionsSummary: order.inclusionsSummary || "",
  };
  return invoice;
}

export function invoiceToCsv(invoices = []) {
  const rows = Array.isArray(invoices) ? invoices : [invoices];
  const header = [
    "invoice_id",
    "status",
    "job_reference",
    "order_id",
    "currency",
    "base_haulage",
    "fuel_surcharge",
    "extras",
    "tax_label",
    "tax_rate",
    "tax_amount",
    "net",
    "gross",
    "epod_id",
    "epod_url",
    "sync_status",
    "sync_target",
  ];
  const lines = [header.join(",")];
  rows.forEach((invoice) => {
    const extras = (invoice.lines || [])
      .filter((line) => ["tolls", "ferries", "customs_port", "waiting_time"].includes(line.code))
      .reduce((sum, line) => sum + money(line.amount), 0);
    const values = [
      invoice.id,
      invoice.status,
      invoice.jobReference,
      invoice.orderId,
      invoice.currency,
      invoice.lines?.find((line) => line.code === "base_haulage")?.amount ?? "",
      invoice.lines?.find((line) => line.code === "fuel_surcharge")?.amount ?? "",
      extras,
      invoice.taxLabel,
      invoice.taxRate,
      invoice.totals?.tax ?? "",
      invoice.totals?.net ?? "",
      invoice.totals?.gross ?? "",
      invoice.epodId,
      invoice.epodUrl,
      invoice.sync?.status || "",
      invoice.sync?.target || "",
    ].map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`);
    lines.push(values.join(","));
  });
  return `${lines.join("\n")}\n`;
}

export function markInvoiceSynced(invoice, target = "custom") {
  const normalized = INVOICE_SYNC_TARGETS.includes(target) ? target : "custom";
  return {
    ...invoice,
    status: invoice.status === "draft" ? "ready" : invoice.status,
    sync: {
      status: "synced",
      target: normalized,
      syncedAt: new Date().toISOString(),
    },
  };
}
