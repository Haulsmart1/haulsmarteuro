import { FX } from "./constants.js";
import { getRegion } from "./regions.js";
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

/**
 * @param {{
 *   distanceKm: number,
 *   vehicleSize?: string,
 *   adr?: boolean,
 *   reefer?: boolean,
 *   weightT?: number,
 *   crossBorder?: boolean,
 *   region?: string,
 * }} input
 */
export function suggestMarketRate(input) {
  const region = getRegion(input.region);
  const distanceKm = Math.max(1, Number(input.distanceKm) || 1);
  const table = BASE_RATES[region.id];
  const fallbackSize = region.vehicleSizes[Math.min(2, region.vehicleSizes.length - 1)].id;
  const size = input.vehicleSize && table[input.vehicleSize] ? input.vehicleSize : fallbackSize;
  let unitRate = table[size];
  if (input.adr) unitRate += region.id === "us" ? 0.35 : 0.18;
  if (input.reefer) unitRate += region.id === "us" ? 0.3 : 0.16;
  if ((input.weightT || 0) > 24) unitRate += 0.08;
  if (input.crossBorder) unitRate += 0.08;
  if (distanceKm < 150) unitRate += region.id === "us" ? 0.25 : 0.22;
  if (distanceKm > 900) unitRate -= 0.08;

  const miles = kmToMiles(distanceKm);
  const currency = region.defaultCurrency;
  let haulage;
  let perDistance;
  let distanceUnit;
  if (region.id === "us") {
    perDistance = round(unitRate, 2);
    haulage = round(unitRate * miles, 0);
    distanceUnit = "mi";
  } else if (region.id === "uk-eu") {
    perDistance = round(unitRate, 2);
    haulage = round(unitRate * distanceKm, 0);
    distanceUnit = "km";
  } else {
    perDistance = round(unitRate, 2);
    haulage = round(unitRate * distanceKm, 0);
    distanceUnit = "km";
  }

  const haulageEur = round(convertMoney(haulage, currency, "EUR"), 0);
  const haulageGbp = round(convertMoney(haulage, currency, "GBP"), 0);
  return {
    region: region.id,
    distanceKm: round(distanceKm, 1),
    distanceMiles: round(miles, 1),
    vehicleSize: size,
    currency,
    distanceUnit,
    ratePerDistance: perDistance,
    eurPerKm: round(convertMoney(region.id === "us" ? haulage / distanceKm : unitRate, currency, "EUR"), 2),
    gbpPerMile: round(convertMoney(haulage, currency, "GBP") / Math.max(miles, 0.1), 2),
    usdPerMile: region.id === "us" ? perDistance : round(convertMoney(haulage, currency, "USD") / Math.max(miles, 0.1), 2),
    haulage: haulage,
    haulageEur,
    haulageGbp,
    perTon: input.weightT ? round(haulage / input.weightT, 2) : null,
    bands: {
      low: round(haulage * 0.92, 0),
      fair: haulage,
      high: round(haulage * 1.12, 0),
      lowEur: round(haulageEur * 0.92, 0),
      fairEur: haulageEur,
      highEur: round(haulageEur * 1.12, 0),
    },
    fx: FX,
    explanation: `${region.label} market co-pilot uses ${size} corridor rates, distance, dangerous-goods/reefer extras and a short-haul premium.`,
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
