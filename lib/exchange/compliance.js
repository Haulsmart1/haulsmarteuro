import { getRegion } from "./regions.js";

/**
 * Deterministic document OCR / field extraction for haulage compliance files.
 * @param {string} text
 * @param {string} [filename]
 * @param {string} [regionId]
 */
export function parseComplianceDocument(text, filename = "", regionId = "uk-eu") {
  const region = getRegion(regionId);
  const source = `${filename}\n${text || ""}`;
  const lower = source.toLowerCase();
  const kind = detectKind(lower, region.id);
  const expiry = extractDate(source, /\b(?:expir(?:y|es)|valid until|valid to)\s*[:\-]?\s*([0-9]{1,2}[./-][0-9]{1,2}[./-][0-9]{2,4}|20\d{2}-\d{2}-\d{2})/i);
  const policyNumber = extractNumber(source, region.id);
  const coverage = extractCoverage(source, region.defaultCurrency);
  const holder = (source.match(/\b(?:insured|holder|carrier|company)\s*[:\-]\s*([A-Za-z0-9 &.'-]{3,60})/i) || [])[1] || "";
  const dgClass = (source.match(/\bclass(?:es)?\s*[:\-]?\s*([1-9](?:\s*,\s*[1-9])*)/i) || [])[1] || "";
  const authority = extractAuthority(source, region.id);
  const expired = expiry ? new Date(expiry) < new Date("2026-12-26") : false;
  const missing = [];
  if (!policyNumber && !authority.dot && !authority.abn) missing.push("document number");
  if (!expiry && !["bol", "waybill", "consignment"].includes(kind)) missing.push("expiry date");
  if (["ocp", "coi"].includes(kind) && !coverage.amount) missing.push("coverage amount");

  const alerts = [];
  if (expired) {
    alerts.push({
      level: "blocker",
      message: `${labelFor(kind)} expired on ${expiry}. Upload a renewed document to lift the restriction.`,
      fix: "renew-document",
    });
  } else if (expiry && daysUntil(expiry) <= 30) {
    alerts.push({
      level: "warning",
      message: `${labelFor(kind)} expires on ${expiry}. Renew within 30 days to keep exchange access.`,
      fix: "schedule-renewal",
    });
  }
  if (region.id === "us" && kind === "fmcsa" && authority.dot && !authority.mc) {
    alerts.push({
      level: "warning",
      message: "DOT number found but MC authority is missing. Confirm active FMCSA operating authority before assigning the load.",
      fix: "verify-fmcsa",
    });
  }
  if (region.id === "au" && kind === "abn" && authority.abn && String(authority.abn).replace(/\s/g, "").length !== 11) {
    alerts.push({
      level: "warning",
      message: "ABN should be 11 digits. Re-check the tax invoice or ABR extract.",
      fix: "verify-abn",
    });
  }
  if (missing.length) {
    alerts.push({
      level: "warning",
      message: `Could not read ${missing.join(", ")}. Check the scan or paste the certificate text.`,
      fix: "reupload",
    });
  }
  if (kind === "unknown") {
    alerts.push({
      level: "info",
      message: `Document type was not recognised for ${region.label}. Tag it as ${region.docs.join(", ")}.`,
      fix: "classify",
    });
  }

  return {
    region: region.id,
    kind,
    holder: holder.trim(),
    policyNumber,
    expiry,
    coverage,
    adrClass: dgClass,
    authority,
    expired,
    valid: !expired && missing.length === 0 && kind !== "unknown",
    alerts,
    guidedFix: alerts[0]?.message || "Document looks complete.",
  };
}

function extractNumber(source, regionId) {
  if (regionId === "us") {
    return (source.match(/\b(?:DOT|USDOT)\s*#?\s*([0-9]{5,8})\b/i) || source.match(/\bMC\s*#?\s*([0-9]{4,8})\b/i) || [])[1] || "";
  }
  if (regionId === "au") {
    return (source.match(/\bABN\s*[:\-]?\s*([0-9 ]{11,14})\b/i) || [])[1] || "";
  }
  return (source.match(/\b(?:policy|certificate|licence|license)\s*(?:no\.?|number|#)?\s*[:\-]?\s*([A-Z0-9\-\/]{5,})/i) || [])[1] || "";
}

function extractAuthority(source, regionId) {
  return {
    dot: regionId === "us" ? (source.match(/\b(?:DOT|USDOT)\s*#?\s*([0-9]{5,8})\b/i) || [])[1] || "" : "",
    mc: regionId === "us" ? (source.match(/\bMC\s*#?\s*([0-9]{4,8})\b/i) || [])[1] || "" : "",
    abn: regionId === "au" ? ((source.match(/\bABN\s*[:\-]?\s*([0-9 ]{11,14})\b/i) || [])[1] || "").replace(/\s/g, "") : "",
    gst: regionId === "au" ? /\bGST\b/i.test(source) : false,
  };
}

function detectKind(lower, regionId) {
  if (regionId === "us") {
    if (/\bfmcsa|dot number|mc number|operating authority\b/.test(lower)) return "fmcsa";
    if (/\bcertificate of insurance|\bcoi\b/.test(lower)) return "coi";
    if (/\bbill of lading|\bbol\b/.test(lower)) return "bol";
    if (/\bhazmat|49 cfr\b/.test(lower)) return "hazmat";
    if (/\beld|hours of service|\bhos\b/.test(lower)) return "eld";
  }
  if (regionId === "asia") {
    if (/\bimdg|dangerous goods declaration\b/.test(lower)) return "imdg";
    if (/\bbill of lading|waybill\b/.test(lower)) return "waybill";
    if (/\bcustoms permit\b/.test(lower)) return "customs-permit";
  }
  if (regionId === "au") {
    if (/\bnhvr|chain of responsibility|\bcor\b/.test(lower)) return "nhvr";
    if (/\badg|australian dangerous goods\b/.test(lower)) return "adg";
    if (/\babn|tax invoice|gst\b/.test(lower)) return "abn";
    if (/\bconsignment note\b/.test(lower)) return "consignment";
  }
  if (/\bocp|carrier.?liability|cmr insurance|goods in transit\b/.test(lower)) return "ocp";
  if (/\bcommunity licence|community license|eu licence|operator licence\b/.test(lower)) return "community-licence";
  if (/\badr\b/.test(lower) && /\bcertificate|training\b/.test(lower)) return "adr-certificate";
  if (/\bcmr\b/.test(lower) && /\bpod|proof of delivery|signed\b/.test(lower)) return "cmr-pod";
  if (/\bcmr\b/.test(lower)) return "cmr";
  return "unknown";
}

function extractCoverage(source, fallbackCurrency) {
  const match = source.match(/\b(?:cover(?:age)?|sum insured|limit)\s*[:\-]?\s*(EUR|GBP|USD|AUD|SGD|€|£|\$)?\s*([0-9][0-9., ]{2,})/i);
  if (!match) return { amount: null, currency: "" };
  const token = match[1] || fallbackCurrency;
  const currency = token === "£" || token === "GBP" ? "GBP" : token === "$" || token === "USD" ? "USD" : token === "AUD" ? "AUD" : token || fallbackCurrency;
  const amount = Number(String(match[2]).replace(/[ ,]/g, "").replace(",", "."));
  return { amount, currency };
}

function extractDate(source, regex) {
  const match = source.match(regex);
  if (!match) return "";
  const raw = match[1];
  if (/^20\d{2}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parts = raw.split(/[./-]/);
  if (parts.length !== 3) return "";
  const [d, m, y] = parts;
  const year = y.length === 2 ? `20${y}` : y;
  return `${year}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

function daysUntil(iso) {
  return Math.round((new Date(iso).getTime() - new Date("2026-12-26").getTime()) / 86400000);
}

function labelFor(kind) {
  return {
    ocp: "OCP / CMR liability policy",
    "community-licence": "EU Community / Operator licence",
    "adr-certificate": "ADR certificate",
    "cmr-pod": "Signed CMR / POD",
    cmr: "CMR",
    fmcsa: "FMCSA / DOT authority",
    coi: "Certificate of insurance",
    bol: "Bill of lading",
    hazmat: "HAZMAT document",
    eld: "ELD / HOS record",
    imdg: "IMDG declaration",
    waybill: "Waybill / Bill of Lading",
    "customs-permit": "Customs permit",
    nhvr: "NHVR / CoR pack",
    adg: "ADG document",
    abn: "ABN / GST record",
    consignment: "Consignment note",
    unknown: "Document",
  }[kind];
}
