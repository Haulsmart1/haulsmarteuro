import { parseAdr, verifyAdrCompliance } from "./adr.js";
import { parseSearchQuery } from "./searchParser.js";
import { resolvePlace, routeDistanceKm } from "./geo.js";
import { suggestMarketRate } from "./pricing.js";

/**
 * Extract a structured freight draft from email, WhatsApp or PDF text.
 * @param {string} text
 */
export function parseFreightIntake(text, regionId = "uk-eu") {
  const source = String(text || "").trim();
  const search = parseSearchQuery(source, undefined, regionId);
  const adr = parseAdr(source);
  const stops = extractStops(source, search);
  const loads = extractLoads(source, search);
  const payment = extractPayment(source);
  const distanceKm = routeDistanceKm(stops);
  const rate = suggestMarketRate({
    region: regionId,
    distanceKm: distanceKm || 400,
    vehicleSize: search.vehicleSize || undefined,
    adr: adr.isAdr,
    adrClass: adr.classId || adr.class,
    reefer: String(search.bodyType || "").includes("reefer"),
    weightT: search.weightT || loads[0]?.weightT,
    crossBorder: stops[0]?.country && stops.at(-1)?.country && stops[0].country !== stops.at(-1).country,
    propulsion: search.propulsion,
    bodyType: search.bodyType,
  });
  const compliance = verifyAdrCompliance(adr);

  return {
    sourcePreview: source.slice(0, 280),
    freightType: search.freightType,
    region: regionId,
    vehicleSize: search.vehicleSize || "",
    bodyType: search.bodyType || "",
    propulsion: search.propulsion || "diesel",
    adrClass: adr.classId || adr.class || "",
    stops,
    loads,
    distanceKm,
    roundtrip: /\bround[- ]?trip|return load\b/i.test(source),
    paymentDeadlineDays: payment.days,
    paymentTerms: payment.terms,
    negotiable: !/\bfixed price|no negotiation\b/i.test(source),
    allowCounterOffers: !/\bno counters?\b/i.test(source),
    publicExchange: !/\bdirect offer|private\b/i.test(source),
    adr,
    adrCompliance: compliance,
    suggestedRate: rate,
    autoReply: adr.isAdr
      ? "Thank you. Please confirm ADR driver certificate, vehicle kit and insurance class before we release the order."
      : "Thank you for the offer. Please confirm vehicle, ETA and all-in rate.",
    confidence: Math.max(search.confidence, stops.length >= 2 ? 0.8 : 0.4),
  };
}

function extractStops(source, search) {
  const stops = [];
  const collection = source.match(/\b(?:collect(?:ion)?|load(?:ing)?|pickup|from)\s*[:\-]?\s*([A-Z]{2})?\s*([A-Z0-9][A-Z0-9\- ]{1,12}|[A-Za-z][A-Za-z .'-]{2,30})/i);
  const delivery = source.match(/\b(?:deliver(?:y)?|unload(?:ing)?|drop|to)\s*[:\-]?\s*([A-Z]{2})?\s*([A-Z0-9][A-Z0-9\- ]{1,12}|[A-Za-z][A-Za-z .'-]{2,30})/i);

  const first = search.origin.country || search.origin.postcode
    ? search.origin
    : collection
      ? toStop("load", collection[1], collection[2])
      : null;
  const last = search.destination.country || search.destination.postcode
    ? search.destination
    : delivery
      ? toStop("unload", delivery[1], delivery[2])
      : null;

  if (first) {
    stops.push({
      type: "load",
      country: first.country,
      postcode: first.postcode,
      city: first.city,
      dateFrom: search.loadingDate || "",
      dateTo: search.loadingDate || "",
      hourFrom: "08:00",
      hourTo: "16:00",
    });
  }
  const extra = [...source.matchAll(/\b(?:via|stop)\s*[:\-]?\s*([A-Z]{2})\s+([A-Z0-9\-]{2,10})/gi)];
  extra.forEach((match) => {
    stops.push({ type: "via", ...toStop("via", match[1], match[2]), dateFrom: "", dateTo: "", hourFrom: "", hourTo: "" });
  });
  if (last) {
    stops.push({
      type: "unload",
      country: last.country,
      postcode: last.postcode,
      city: last.city,
      dateFrom: "",
      dateTo: "",
      hourFrom: "08:00",
      hourTo: "16:00",
    });
  }
  return stops;
}

function toStop(type, country, token) {
  const resolved = resolvePlace(String(token || "").trim(), country || undefined);
  return {
    type,
    country: (country || resolved?.country || "").toUpperCase(),
    postcode: resolved?.postcode || String(token || "").trim(),
    city: resolved?.city || "",
  };
}

function extractLoads(source, search) {
  const pallets = source.match(/\b(\d+)\s*(?:pallets?|plt)\b/i);
  const weightT = search.weightT || (source.match(/\b(\d+(?:\.\d+)?)\s*t\b/i) ? Number(RegExp.$1) : null);
  return [
    {
      description: source.split("\n").find((line) => /pallet|goods|cargo|batter|steel|food/i.test(line)) || "General cargo",
      quantity: pallets ? Number(pallets[1]) : 1,
      weightT: weightT || 0,
      stackable: /\bstackable\b/i.test(source),
      palletExchange: /\bpallet exchange|EUR[- ]?pallets?\b/i.test(source),
      ldm: search.ldm,
    },
  ];
}

function extractPayment(source) {
  const days = source.match(/\b(\d{1,2})\s*days?\b/i);
  return {
    days: days ? Number(days[1]) : 30,
    terms: /\bsafe\s*pay|payment protection\b/i.test(source) ? "SafePay" : "standard",
  };
}
