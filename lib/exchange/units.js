import { KM_PER_MILE, MILE_PER_KM } from "./constants.js";
import { getRegion } from "./regions.js";

export const FX_TO_EUR = {
  EUR: 1,
  GBP: 1 / 0.862,
  PLN: 1 / 4.28,
  USD: 0.92,
  SGD: 0.69,
  JPY: 0.0061,
  CNY: 0.128,
  INR: 0.011,
  MYR: 0.21,
  AED: 0.25,
  AUD: 0.6,
};

export const LB_PER_KG = 2.2046226218;
export const KG_PER_SHORT_TON = 907.18474;

/** @param {number} miles */
export function milesToKm(miles) {
  return Number(miles) * KM_PER_MILE;
}

/** @param {number} km */
export function kmToMiles(km) {
  return Number(km) * MILE_PER_KM;
}

/**
 * @param {number} value
 * @param {'mi'|'km'} from
 * @param {'mi'|'km'} to
 */
export function convertDistance(value, from, to) {
  const n = Number(value) || 0;
  if (from === to) return n;
  return from === "mi" ? milesToKm(n) : kmToMiles(n);
}

/** @param {number} gbp */
export function gbpToEur(gbp) {
  return Number(gbp) / 0.862;
}

/** @param {number} eur */
export function eurToGbp(eur) {
  return Number(eur) * 0.862;
}

/** @param {number} eur */
export function eurToPln(eur) {
  return Number(eur) * 4.28;
}

/**
 * @param {number} amount
 * @param {string} from
 * @param {string} to
 */
export function convertMoney(amount, from, to) {
  const n = Number(amount) || 0;
  if (from === to) return n;
  const eur = n * (FX_TO_EUR[from] ?? 1);
  return eur / (FX_TO_EUR[to] ?? 1);
}

/** @param {number} kg */
export function kgToLb(kg) {
  return Number(kg) * LB_PER_KG;
}

/** @param {number} lb */
export function lbToKg(lb) {
  return Number(lb) / LB_PER_KG;
}

/** @param {number} tonnes */
export function tonnesToShortTons(tonnes) {
  return (Number(tonnes) * 1000) / KG_PER_SHORT_TON;
}

/**
 * @param {number} value
 * @param {string} unit
 * @param {string} regionId
 */
export function normalizeWeightToKg(value, unit, regionId) {
  const n = Number(value) || 0;
  const region = getRegion(regionId);
  const u = (unit || region.weightUnit || "t").toLowerCase();
  if (u === "kg") return n;
  if (u === "t" || u === "tonne" || u === "tonnes") return n * 1000;
  if (u === "lb" || u === "lbs") return lbToKg(n);
  if (u === "short-ton" || u === "st") return n * KG_PER_SHORT_TON;
  return n;
}

/** @param {number} value @param {number} [digits] */
export function round(value, digits = 2) {
  const f = 10 ** digits;
  return Math.round((Number(value) + Number.EPSILON) * f) / f;
}

/**
 * @param {number} amount
 * @param {string} currency
 * @param {string} [regionId]
 */
export function formatMoney(amount, currency, regionId) {
  const region = getRegion(regionId);
  try {
    return new Intl.NumberFormat(region.locale, { style: "currency", currency }).format(Number(amount) || 0);
  } catch {
    return `${round(amount, 2)} ${currency}`;
  }
}
