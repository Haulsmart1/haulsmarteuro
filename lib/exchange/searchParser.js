import { BODY_TYPES, VEHICLE_SIZES } from "./constants.js";
import { CATALOG_ALIASES, PROPULSION_IDS } from "./catalog.js";
import { parseAdr } from "./adr.js";
import { resolvePlace } from "./geo.js";

const BODY_ALIASES = {
  curtainsider: "curtainsider",
  curtain: "curtainsider",
  tent: "curtainsider",
  tautliner: "curtainsider",
  box: "box",
  rigid: "rigid",
  reefer: "reefer",
  cooler: "reefer",
  fridge: "reefer",
  isotherm: "isotherm",
  "meat-hanging": "meat-hanging",
  meat: "meat-hanging",
  tanker: "tanker",
  tank: "tanker",
  tipper: "steel-tipper",
  "steel tipper": "steel-tipper",
  "aluminium tipper": "aluminium-tipper",
  flatbed: "flatbed",
  flat: "flatbed",
  mega: "mega",
  "tow truck": "tow-truck",
  "dry van": "dry-van",
  "53'": "dry-van",
  "step-deck": "step-deck",
  "step deck": "step-deck",
  rgn: "step-deck",
  hotshot: "hotshot",
  sprinter: "sprinter",
  "wing van": "wing-van",
  container: "container",
  "b-double": "b-double",
  "road train": "road-train",
  "flat-top": "flat-top",
  "flat top": "flat-top",
  mezzanine: "mezzanine",
};

const SIZE_ALIASES = {
  "13.6": "semi-trailer",
  "13.6m": "semi-trailer",
  artic: "semi-trailer",
  "semi-trailer": "semi-trailer",
  trailer: "semi-trailer",
  solo: "solo",
  rigid: "solo",
  van: "van",
  "double trailer": "double-trailer",
  "double-trailer": "double-trailer",
  "53 dry": "dry-van-53",
  "53' dry": "dry-van-53",
  "53 reefer": "reefer-53",
  hotshot: "hotshot",
  sprinter: "sprinter",
  "box truck": "box-truck",
  "40 hc": "container-40hc",
  "40' hc": "container-40hc",
  "20'": "container-20",
  "wing van": "wing-van",
  "b-double": "b-double",
  "road train triple": "road-train-triple",
  "road train": "road-train-double",
};

const MONTHS = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8,
  september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

/**
 * @param {string} text
 * @param {Date} [now]
 */
export function parseSearchQuery(text, now = new Date("2026-12-26T12:00:00Z"), regionId = "uk-eu") {
  const source = String(text || "").trim();
  const lower = source.toLowerCase();
  const adr = parseAdr(source);
  const usLane = source.match(/\b([A-Z]{2})\s+(\d{5})\s+(?:to|→|->|-)\s+([A-Z]{2})\s+(\d{5})\b/);
  const auLane = source.match(/\b(NSW|VIC|QLD|SA|WA|TAS|NT|ACT)\s+(\d{4})\s+(?:to|→|->|-)\s+(NSW|VIC|QLD|SA|WA|TAS|NT|ACT)\s+(\d{4})\b/i);

  let bodyType = "";
  const catalogAliases = { ...BODY_ALIASES, ...CATALOG_ALIASES };
  for (const [alias, id] of Object.entries(catalogAliases).sort((a, b) => b[0].length - a[0].length)) {
    if (aliasMatch(lower, alias)) {
      bodyType = id;
      break;
    }
  }

  let propulsion = "";
  if (/\b(hvo100|hvo|renewable diesel)\b/.test(lower)) propulsion = "hvo";
  else if (/\b(bio[- ]?lng|rng)\b/.test(lower)) propulsion = "bio-lng";
  else if (/\b(battery electric|bev|electric truck|\bev\b)\b/.test(lower)) propulsion = "ev";
  else if (/\b(hydrogen|fuel cell|fcev)\b/.test(lower)) propulsion = "hydrogen";
  else if (/\bdiesel\b/.test(lower)) propulsion = "diesel";
  if (propulsion && !PROPULSION_IDS.includes(propulsion)) propulsion = "";

  let vehicleSize = "";
  const lengthMatch = lower.match(/\b(\d{1,2}(?:\.\d)?)\s*m\b/);
  if (lengthMatch && Number(lengthMatch[1]) >= 13) vehicleSize = "semi-trailer";
  if (/\b53\s*(?:ft|')/.test(lower) && /\bdry van\b/.test(lower)) vehicleSize = "dry-van-53";
  for (const [alias, id] of Object.entries(SIZE_ALIASES).sort((a, b) => b[0].length - a[0].length)) {
    if (alias === "van" && /\bdry van\b/.test(lower)) continue;
    if (aliasMatch(lower, alias)) {
      vehicleSize = id;
      break;
    }
  }

  const weightMatch = lower.match(/\b(\d+(?:\.\d+)?)\s*(t|tonnes?|tons?)\b/) || lower.match(/\b(\d+(?:\.\d+)?)\s*kg\b/);
  let weightT = null;
  if (weightMatch) {
    weightT = weightMatch[2] ? Number(weightMatch[1]) : Number(weightMatch[1]) / 1000;
  }

  const ldmMatch = lower.match(/\b(\d+(?:\.\d+)?)\s*ldm\b/);
  const freightType = /\bltl|part[- ]load|groupage\b/.test(lower)
    ? "LTL"
    : /\bmulti[- ]?freight\b/.test(lower)
      ? "Multifreight"
      : "FTL";

  const route = usLane
    ? { origin: placeFrom("US", usLane[2]), destination: placeFrom("US", usLane[4]) }
    : auLane
      ? { origin: placeFrom("AU", auLane[2]), destination: placeFrom("AU", auLane[4]) }
      : parseRoute(source);
  const date = parseDate(lower, now);
  const weightLb = lower.match(/\b(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds)\b/);
  if (weightLb && !weightT) weightT = Number(weightLb[1].replace(/,/g, "")) / 2204.62;

  return {
    raw: source,
    region: regionId,
    freightType,
    origin: route.origin,
    destination: route.destination,
    excludeCabotage: /\bexclude cabotage|no cabotage\b/.test(lower),
    vehicleSize: vehicleSize || (lengthMatch ? "semi-trailer" : ""),
    bodyType,
    propulsion,
    lengthM: lengthMatch ? Number(lengthMatch[1]) : null,
    weightT,
    ldm: ldmMatch ? Number(ldmMatch[1]) : null,
    adr: adr.isAdr,
    adrClass: adr.classId || adr.class || "",
    loadingDate: date,
    certificates: adr.isAdr ? ["ADR"] : [],
    confidence: scoreConfidence({ route, bodyType, vehicleSize, weightT, date }),
  };
}

function aliasMatch(lower, alias) {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(lower);
}

function parseRoute(source) {
  const viaTo = source.match(/\b([A-Z]{2})\s+([A-Z0-9][A-Z0-9\- ]{1,10})\s+(?:to|→|->|-)\s+([A-Z]{2})\s+([A-Z0-9][A-Z0-9\- ]{1,10})\b/i);
  if (viaTo) {
    return {
      origin: placeFrom(viaTo[1], viaTo[2]),
      destination: placeFrom(viaTo[3], viaTo[4]),
    };
  }
  const cities = source.match(/\b(?:from\s+)?([A-Za-z][A-Za-z .'-]{1,40}?)(?:,\s*[A-Z]{2})?\s+(?:to|→|->)\s+([A-Za-z][A-Za-z .'-]{1,40})(?:,\s*[A-Z]{2})?/i);
  if (cities) {
    return {
      origin: placeFrom("", cities[1]),
      destination: placeFrom("", cities[2]),
    };
  }
  return { origin: emptyPlace(), destination: emptyPlace() };
}

function placeFrom(country, token) {
  const cleaned = String(token || "").trim().replace(/,.*$/, "").replace(/\s+(?:\d.*|dry van|b-double|curtainsider|reefer).*$/i, "");
  const resolved = resolvePlace(cleaned, country || undefined);
  return {
    country: (country || resolved?.country || "").toUpperCase(),
    postcode: resolved?.postcode || cleaned,
    city: resolved?.city || "",
    radiusKm: 50,
    exclude: false,
  };
}

function emptyPlace() {
  return { country: "", postcode: "", city: "", radiusKm: 50, exclude: false };
}

function parseDate(lower, now) {
  const iso = lower.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];
  const named = lower.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})\b/);
  if (named) {
    const month = MONTHS[named[1]];
    const day = Number(named[2]);
    let year = now.getUTCFullYear();
    const candidate = new Date(Date.UTC(year, month, day));
    if (candidate < new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))) {
      year += 1;
    }
    return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return "";
}

function scoreConfidence(parts) {
  let score = 0.2;
  if (parts.route.origin.country || parts.route.origin.city) score += 0.25;
  if (parts.route.destination.country || parts.route.destination.city) score += 0.25;
  if (parts.bodyType || parts.vehicleSize) score += 0.15;
  if (parts.weightT) score += 0.1;
  if (parts.date) score += 0.05;
  return Math.min(0.99, Math.round(score * 100) / 100);
}

export { BODY_TYPES, VEHICLE_SIZES };
