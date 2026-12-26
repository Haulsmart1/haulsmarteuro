import { FX } from "./constants.js";
import {
  catalogLabel,
  getCatalogItem,
  getPropulsion,
  isHighSecurityAdr,
  resolveAdrClass,
  specialistRangesForRegion,
} from "./catalog.js";
import { calculateFuelSurcharge } from "./fuelSurcharge.js";
import { GREEN_FLEET_PREMIUMS, getRegion } from "./regions.js";
import { kmToMiles, round, convertMoney } from "./units.js";

const BASE_RATES = {
  "uk-eu": {
    van: 0.95, solo: 1.25, "semi-trailer": 1.45, "double-trailer": 1.7,
  },
  us: {
    sprinter: 1.55, hotshot: 1.95, "box-truck": 2.15, "dry-van-53": 2.4, "reefer-53": 2.75, flatbed: 2.85, "step-deck": 3.05,
  },
  asia: {
    "container-20": 1.25, "container-40hc": 1.55, "wing-van": 1.1, "box-truck": 0.95, flatbed: 1.2, reefer: 1.45, "cross-border": 1.7,
  },
  au: {
    rigid: 2.7, "semi-trailer": 3.45, "b-double": 4.2, "road-train-double": 4.9, "road-train-triple": 5.6, mezzanine: 3.7,
  },
};

function specialistKeys(input) {
  const keys = [];
  const body = getCatalogItem(input.bodyType);
  if (body?.specialist) keys.push(body.specialist);
  if (input.reefer || String(input.bodyType || "").includes("reefer")) keys.push("reefer");
  if (String(input.bodyType || "").includes("flatbed") || input.bodyType === "flat-top" || input.bodyType === "step-deck") keys.push("flatbed");
  const equipment = Array.isArray(input.equipment) ? input.equipment : [];
  if (input.crane || equipment.includes("crane") || equipment.includes("moffett")) keys.push("crane");
  if (input.lowLoader || ["low-loader", "rgn", "plant-carrier"].includes(input.bodyType)) keys.push("low-loader");
  if (input.walkingFloor || input.bodyType === "walking-floor") keys.push("walking-floor");
  if (input.fuelTanker || ["fuel-tanker", "chemical-tanker", "cryogenic-tanker"].includes(input.bodyType)) keys.push("fuel-tanker");
  const adr = resolveAdrClass(input.adrClass || input.adrDivision);
  if (adr && isHighSecurityAdr(adr.id)) keys.push("adr-high-security");
  else if (input.adr || adr) keys.push("adr");
  return [...new Set(keys)];
}

/**
 * Specialist / ADR supplements are guidance ranges above the base mileage floor.
 * They are never locked into the posting floor.
 * @param {Record<string, any>} input
 */
export function specialistSupplementGuidance(input = {}) {
  const region = getRegion(input.region);
  const ranges = specialistRangesForRegion(region.id);
  const keys = specialistKeys(input);
  const items = keys.map((key) => {
    const range = ranges[key] || ranges.specialist;
    return {
      id: key,
      label: key === "adr"
        ? `${region.dgScheme} Classes 2–6 / 8 / 9 supplement`
        : key === "adr-high-security"
          ? "Specialist High-Security / Bespoke Quote (Class 1 Explosives or Class 7 Radioactive)"
          : `${catalogLabel(input.bodyType) || key} supplement`,
      minPerDistance: range.min,
      maxPerDistance: range.max,
      unit: range.unit,
      bespoke: key === "adr-high-security",
    };
  });
  const min = items.reduce((sum, item) => sum + item.minPerDistance, 0);
  const max = items.reduce((sum, item) => sum + item.maxPerDistance, 0);
  const mid = items.length ? round((min + max) / 2, 2) : 0;
  const adr = resolveAdrClass(input.adrClass || input.adrDivision);
  const highSecurity = Boolean(adr && isHighSecurityAdr(adr.id));
  return {
    region: region.id,
    items,
    minPerDistance: round(min, 2),
    maxPerDistance: round(max, 2),
    midPerDistance: mid,
    highSecurity,
    league: highSecurity ? "high-security" : items.some((item) => item.id === "adr") ? "standard-adr" : items.length ? "specialist" : "none",
    explanation: highSecurity
      ? "Class 1 Explosives and Class 7 Radioactive sit in a separate Specialist High-Security / Bespoke Quote league. Do not apply the standard ADR uplift; carriers must counter-offer a bespoke rate."
      : items.length
        ? "Specialist Equipment / ADR Supplement is a guidance range above the basic mileage floor. It is not locked into a single posted price."
        : "No specialist equipment or ADR supplement applies. The regional minimum remains the basic haulage mileage floor.",
  };
}

/**
 * @param {{
 *   distanceKm: number,
 *   vehicleSize?: string,
 *   adr?: boolean,
 *   adrClass?: string,
 *   reefer?: boolean,
 *   weightT?: number,
 *   crossBorder?: boolean,
 *   region?: string,
 *   propulsion?: string,
 *   bodyType?: string,
 *   equipment?: string[],
 *   baseRate?: number,
 * }} input
 */
export function suggestMarketRate(input) {
  const region = getRegion(input.region);
  const distanceKm = Math.max(1, Number(input.distanceKm) || 1);
  const table = BASE_RATES[region.id];
  const fallbackSize = region.vehicleSizes[Math.min(2, region.vehicleSizes.length - 1)].id;
  const size = input.vehicleSize && table[input.vehicleSize] ? input.vehicleSize : fallbackSize;
  let unitRate = table[size];
  if ((input.weightT || 0) > 24) unitRate += 0.08;
  if (input.crossBorder) unitRate += 0.08;
  if (distanceKm < 150) unitRate += region.id === "us" ? 0.25 : 0.22;
  if (distanceKm > 900) unitRate -= 0.08;

  const propulsion = getPropulsion(input.propulsion);
  const premium = (region.greenFleetPremiums || GREEN_FLEET_PREMIUMS)[propulsion.id] || 0;
  unitRate *= 1 + premium;

  const miles = kmToMiles(distanceKm);
  const currency = region.defaultCurrency;
  let haulage;
  let perDistance;
  let distanceUnit;
  if (region.id === "us") {
    perDistance = round(unitRate, 2);
    haulage = round(unitRate * miles, 0);
    distanceUnit = "mi";
  } else {
    perDistance = round(unitRate, 2);
    haulage = round(unitRate * distanceKm, 0);
    distanceUnit = "km";
  }

  const fsc = calculateFuelSurcharge({
    region: region.id,
    vehicleSize: size,
    propulsion: propulsion.id,
    distanceKm,
    currency: region.id === "uk-eu" ? "EUR" : currency,
    baseRate: haulage,
  });
  const specialist = specialistSupplementGuidance({ ...input, region: region.id, vehicleSize: size });
  const supplementMin = region.id === "us"
    ? round(specialist.minPerDistance * miles, 0)
    : round(specialist.minPerDistance * distanceKm, 0);
  const supplementMax = region.id === "us"
    ? round(specialist.maxPerDistance * miles, 0)
    : round(specialist.maxPerDistance * distanceKm, 0);
  const haulageEur = round(convertMoney(haulage, currency, "EUR"), 0);
  const haulageGbp = round(convertMoney(haulage, currency, "GBP"), 0);
  const allInRate = round(haulage + fsc.surchargeTotal, 2);

  return {
    region: region.id,
    distanceKm: round(distanceKm, 1),
    distanceMiles: round(miles, 1),
    vehicleSize: size,
    propulsion: propulsion.id,
    propulsionLabel: propulsion.label,
    currency,
    distanceUnit,
    ratePerDistance: perDistance,
    eurPerKm: round(convertMoney(region.id === "us" ? haulage / distanceKm : unitRate, currency, "EUR"), 2),
    gbpPerMile: round(convertMoney(haulage, currency, "GBP") / Math.max(miles, 0.1), 2),
    usdPerMile: region.id === "us" ? perDistance : round(convertMoney(haulage, currency, "USD") / Math.max(miles, 0.1), 2),
    haulage,
    baseRate: haulage,
    fuelSurcharge: fsc.surchargeTotal,
    fscPercent: fsc.fscPercent,
    allInRate,
    co2SavedKg: fsc.co2SavedKg,
    haulageEur,
    haulageGbp,
    perTon: input.weightT ? round(haulage / input.weightT, 2) : null,
    specialistSupplement: {
      ...specialist,
      minTotal: supplementMin,
      maxTotal: supplementMax,
    },
    greenFleetPremium: premium,
    bands: {
      low: round(haulage * 0.92, 0),
      fair: haulage,
      high: round(haulage * 1.12, 0),
      lowEur: round(haulageEur * 0.92, 0),
      fairEur: haulageEur,
      highEur: round(haulageEur * 1.12, 0),
    },
    fx: FX,
    fsc,
    explanation: `${region.label} market co-pilot uses ${size} corridor rates as the basic haulage mileage, then adds a transparent fuel surcharge. ${propulsion.green ? `${propulsion.label} green-fleet guidance applies a ${Math.round(premium * 100)}% floor premium. ` : ""}${specialist.explanation} ${fsc.co2SavedKg ? `Estimated CO₂ saved vs diesel: ${fsc.co2SavedKg} kg.` : ""}`.trim(),
  };
}

/**
 * One-click carrier counter-offer preset above the basic mileage floor.
 * @param {Record<string, any>} load
 */
export function specialistCounterOfferPreset(load = {}) {
  const market = suggestMarketRate({
    region: load.region,
    distanceKm: load.distanceKm,
    vehicleSize: load.vehicleSize,
    propulsion: load.propulsion,
    bodyType: load.bodyType,
    equipment: load.equipment,
    adr: load.adr,
    adrClass: load.adrClass,
    reefer: String(load.bodyType || "").includes("reefer"),
    weightT: load.weightT,
    crossBorder: load.originCountry !== load.destCountry,
  });
  const midSupplement = market.specialistSupplement.highSecurity
    ? market.specialistSupplement.maxTotal
    : round((market.specialistSupplement.minTotal + market.specialistSupplement.maxTotal) / 2, 0);
  const price = round(Math.max(Number(load.price) || 0, market.baseRate) + market.fuelSurcharge + midSupplement, 0);
  return {
    price,
    currency: load.currency || market.currency,
    baseMileage: market.baseRate,
    fuelSurcharge: market.fuelSurcharge,
    specialistSupplement: midSupplement,
    highSecurity: market.specialistSupplement.highSecurity,
    label: market.specialistSupplement.highSecurity
      ? "Bespoke high-security counter-offer"
      : "Counter-offer specialist / ADR supplement",
    explanation: market.specialistSupplement.explanation,
  };
}

/**
 * @param {number} price
 * @param {string} currency
 * @param {number} distanceKm
 */
export function rateBreakdown(price, currency, distanceKm) {
  const km = Math.max(Number(distanceKm) || 0, 0.1);
  const miles = kmToMiles(km);
  const eur = convertMoney(price, currency, "EUR");
  const gbp = convertMoney(price, currency, "GBP");
  const usd = convertMoney(price, currency, "USD");
  const aud = convertMoney(price, currency, "AUD");
  return {
    price: Number(price) || 0,
    currency,
    distanceKm: round(km, 1),
    distanceMiles: round(miles, 1),
    eurPerKm: round(eur / km, 2),
    gbpPerMile: round(gbp / miles, 2),
    usdPerMile: round(usd / miles, 2),
    audPerKm: round(aud / km, 2),
    usdPerKm: round(usd / km, 2),
    eur: round(eur, 2),
    gbp: round(gbp, 2),
    usd: round(usd, 2),
    aud: round(aud, 2),
  };
}
