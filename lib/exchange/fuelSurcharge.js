import { getRegion, isRegionId } from "./regions.js";
import { getPropulsion, isPropulsionId } from "./catalog.js";
import { kmToMiles, milesToKm, round } from "./units.js";

export const BENCHMARK_UPDATED_AT = "2026-12-21T09:30:00.000Z";

const DIESEL_CO2_KG_PER_L = 2.68;
const HVO_CO2_KG_PER_L = 0.32;
const BIO_LNG_CO2_KG_PER_KG = 0.54;
const EV_CO2_KG_PER_KWH = 0.05;
const HYDROGEN_CO2_KG_PER_KG = 0;

const DEFAULT_BENCHMARKS = {
  "uk-eu": {
    source: "DESNZ Weekly Road Fuel Prices / EU Weekly Oil Bulletin",
    sourceShort: "DESNZ / EU Oil Bulletin",
    currency: "GBP",
    secondaryCurrency: "EUR",
    fuels: {
      diesel: { gbp: 1.817, eur: 1.62, unit: "per-litre", label: "Diesel" },
      hvo: { gbp: 2.045, eur: 1.86, unit: "per-litre", label: "HVO" },
      "bio-lng": { gbp: 1.38, eur: 1.24, unit: "per-kg", label: "Bio-LNG" },
      ev: { gbp: 0.32, eur: 0.28, unit: "per-kwh", label: "Commercial depot EV" },
      hydrogen: { gbp: 12.4, eur: 11.6, unit: "per-kg", label: "Hydrogen" },
    },
    baseline: {
      diesel: { gbp: 1.45, eur: 1.35 },
      hvo: { gbp: 1.72, eur: 1.58 },
      "bio-lng": { gbp: 1.18, eur: 1.08 },
      ev: { gbp: 0.26, eur: 0.23 },
      hydrogen: { gbp: 11.2, eur: 10.5 },
    },
  },
  us: {
    source: "DOE / EIA Weekly On-Highway Diesel",
    sourceShort: "DOE/EIA",
    currency: "USD",
    fuels: {
      diesel: { usd: 4.786, unit: "per-gallon", label: "On-highway diesel" },
      hvo: { usd: 5.42, unit: "per-gallon", label: "Renewable diesel (HVO)" },
      "bio-lng": { usd: 2.86, unit: "per-dge", label: "RNG / LNG" },
      ev: { usd: 0.22, unit: "per-kwh", label: "Heavy-duty EV" },
      hydrogen: { usd: 14.2, unit: "per-kg", label: "Hydrogen" },
    },
    baseline: {
      diesel: { usd: 3.5 },
      hvo: { usd: 4.05 },
      "bio-lng": { usd: 2.35 },
      ev: { usd: 0.18 },
      hydrogen: { usd: 12.8 },
    },
  },
  asia: {
    source: "Singapore MOPS / regional diesel benchmark",
    sourceShort: "Singapore MOPS",
    currency: "USD",
    fuels: {
      diesel: { usd: 0.94, unit: "per-litre", label: "Diesel" },
      hvo: { usd: 1.08, unit: "per-litre", label: "HVO / biodiesel" },
      "bio-lng": { usd: 0.82, unit: "per-kg", label: "LNG" },
      ev: { usd: 0.18, unit: "per-kwh", label: "Commercial EV" },
      hydrogen: { usd: 11.4, unit: "per-kg", label: "Hydrogen" },
    },
    baseline: {
      diesel: { usd: 0.78 },
      hvo: { usd: 0.9 },
      "bio-lng": { usd: 0.7 },
      ev: { usd: 0.15 },
      hydrogen: { usd: 10.2 },
    },
  },
  au: {
    source: "AIP Terminal Gate Price",
    sourceShort: "AIP TGP",
    currency: "AUD",
    fuels: {
      diesel: { aud: 1.94, unit: "per-litre", label: "Diesel" },
      hvo: { aud: 2.22, unit: "per-litre", label: "HVO / biodiesel" },
      "bio-lng": { aud: 1.68, unit: "per-kg", label: "LNG" },
      ev: { aud: 0.3, unit: "per-kwh", label: "Commercial EV" },
      hydrogen: { aud: 16.5, unit: "per-kg", label: "Hydrogen" },
    },
    baseline: {
      diesel: { aud: 1.65 },
      hvo: { aud: 1.88 },
      "bio-lng": { aud: 1.42 },
      ev: { aud: 0.24 },
      hydrogen: { aud: 14.8 },
    },
  },
};

const CONSUMPTION = {
  "uk-eu": {
    van: { diesel: 11, hvo: 11, "bio-lng": 9.4, ev: 28, hydrogen: 1.3 },
    solo: { diesel: 22, hvo: 22, "bio-lng": 18.8, ev: 85, hydrogen: 4.2 },
    "semi-trailer": { diesel: 32, hvo: 32, "bio-lng": 27.2, ev: 140, hydrogen: 8.4 },
    "double-trailer": { diesel: 38, hvo: 38, "bio-lng": 32.4, ev: 165, hydrogen: 9.8 },
  },
  us: {
    sprinter: { diesel: 18, hvo: 18, "bio-lng": 16, ev: 1.6, hydrogen: 0.08 },
    hotshot: { diesel: 12, hvo: 12, "bio-lng": 10.5, ev: 1.15, hydrogen: 0.055 },
    "box-truck": { diesel: 8.2, hvo: 8.2, "bio-lng": 7.2, ev: 0.85, hydrogen: 0.04 },
    "dry-van-53": { diesel: 6.5, hvo: 6.5, "bio-lng": 5.8, ev: 0.52, hydrogen: 0.028 },
    "reefer-53": { diesel: 6.0, hvo: 6.0, "bio-lng": 5.4, ev: 0.48, hydrogen: 0.026 },
    flatbed: { diesel: 6.2, hvo: 6.2, "bio-lng": 5.5, ev: 0.5, hydrogen: 0.027 },
    "step-deck": { diesel: 5.8, hvo: 5.8, "bio-lng": 5.2, ev: 0.47, hydrogen: 0.025 },
  },
  asia: {
    "container-20": { diesel: 28, hvo: 28, "bio-lng": 24, ev: 125, hydrogen: 7.4 },
    "container-40hc": { diesel: 34, hvo: 34, "bio-lng": 29, ev: 148, hydrogen: 8.8 },
    "wing-van": { diesel: 26, hvo: 26, "bio-lng": 22, ev: 118, hydrogen: 7.0 },
    "box-truck": { diesel: 18, hvo: 18, "bio-lng": 15.4, ev: 72, hydrogen: 3.6 },
    flatbed: { diesel: 30, hvo: 30, "bio-lng": 25.6, ev: 132, hydrogen: 7.8 },
    reefer: { diesel: 33, hvo: 33, "bio-lng": 28, ev: 150, hydrogen: 8.6 },
    "cross-border": { diesel: 36, hvo: 36, "bio-lng": 30.6, ev: 158, hydrogen: 9.2 },
  },
  au: {
    rigid: { diesel: 24, hvo: 24, "bio-lng": 20.4, ev: 95, hydrogen: 4.8 },
    "semi-trailer": { diesel: 34, hvo: 34, "bio-lng": 29, ev: 148, hydrogen: 8.8 },
    "b-double": { diesel: 48, hvo: 48, "bio-lng": 41, ev: 190, hydrogen: 11.4 },
    "road-train-double": { diesel: 58, hvo: 58, "bio-lng": 49.5, ev: 220, hydrogen: 13.2 },
    "road-train-triple": { diesel: 68, hvo: 68, "bio-lng": 58, ev: 250, hydrogen: 15.0 },
    mezzanine: { diesel: 36, hvo: 36, "bio-lng": 30.6, ev: 155, hydrogen: 9.0 },
  },
};

const ENV_KEYS = {
  "uk-eu": {
    diesel: ["HAULSMART_FUEL_UK_EU_DIESEL_GBP", "HAULSMART_FUEL_UK_EU_DIESEL"],
    hvo: ["HAULSMART_FUEL_UK_EU_HVO"],
    "bio-lng": ["HAULSMART_FUEL_UK_EU_BIO_LNG"],
    ev: ["HAULSMART_FUEL_UK_EU_EV"],
    hydrogen: ["HAULSMART_FUEL_UK_EU_HYDROGEN"],
  },
  us: {
    diesel: ["HAULSMART_FUEL_US_DIESEL"],
    hvo: ["HAULSMART_FUEL_US_HVO"],
    "bio-lng": ["HAULSMART_FUEL_US_BIO_LNG"],
    ev: ["HAULSMART_FUEL_US_EV"],
    hydrogen: ["HAULSMART_FUEL_US_HYDROGEN"],
  },
  asia: {
    diesel: ["HAULSMART_FUEL_ASIA_DIESEL"],
    hvo: ["HAULSMART_FUEL_ASIA_HVO"],
    "bio-lng": ["HAULSMART_FUEL_ASIA_BIO_LNG"],
    ev: ["HAULSMART_FUEL_ASIA_EV"],
    hydrogen: ["HAULSMART_FUEL_ASIA_HYDROGEN"],
  },
  au: {
    diesel: ["HAULSMART_FUEL_AU_DIESEL"],
    hvo: ["HAULSMART_FUEL_AU_HVO"],
    "bio-lng": ["HAULSMART_FUEL_AU_BIO_LNG"],
    ev: ["HAULSMART_FUEL_AU_EV"],
    hydrogen: ["HAULSMART_FUEL_AU_HYDROGEN"],
  },
};

function readNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function envOverride(regionId, propulsion, env = process.env) {
  try {
    const json = env.HAULSMART_FUEL_INDEX_JSON;
    if (json) {
      const parsed = JSON.parse(json);
      const node = parsed?.[regionId]?.[propulsion];
      const fromJson = readNumber(node?.price ?? node?.gbp ?? node?.usd ?? node?.aud ?? node?.eur ?? node);
      if (fromJson) return fromJson;
    }
  } catch {
    // Ignore malformed live index JSON and keep deterministic defaults.
  }
  const keys = ENV_KEYS[regionId]?.[propulsion] || [];
  for (const key of keys) {
    const value = readNumber(env[key]);
    if (value) return value;
  }
  return null;
}

function priceKey(regionId, currency) {
  if (regionId === "uk-eu") return currency === "EUR" || currency === "PLN" ? "eur" : "gbp";
  if (regionId === "us") return "usd";
  if (regionId === "au") return "aud";
  return "usd";
}

function unitLabel(regionId, propulsion, currency) {
  const fuel = DEFAULT_BENCHMARKS[regionId].fuels[propulsion];
  if (propulsion === "ev") return `${currency}/kWh`;
  if (propulsion === "hydrogen" || propulsion === "bio-lng") {
    return regionId === "us" && propulsion === "bio-lng" ? `${currency}/DGE` : `${currency}/kg`;
  }
  if (regionId === "us") return `${currency}/gal`;
  return `${currency}/L`;
}

function cloneBenchmarks(regionId, env = process.env) {
  const pack = DEFAULT_BENCHMARKS[regionId];
  const fuels = {};
  for (const [id, fuel] of Object.entries(pack.fuels)) {
    const next = { ...fuel };
    const override = envOverride(regionId, id, env);
    if (override) {
      const key = priceKey(regionId, pack.currency);
      next[key] = override;
      next.liveOverride = true;
    }
    fuels[id] = next;
  }
  return {
    region: regionId,
    source: pack.source,
    sourceShort: pack.sourceShort,
    currency: pack.currency,
    secondaryCurrency: pack.secondaryCurrency || null,
    updatedAt: BENCHMARK_UPDATED_AT,
    updatedLabel: "Benchmark updated",
    liveOverride: Object.values(fuels).some((fuel) => fuel.liveOverride),
    fuels,
    baseline: pack.baseline,
  };
}

/** @param {string} [regionId] @param {NodeJS.ProcessEnv} [env] */
export function getRegionalBenchmarks(regionId = "uk-eu", env = process.env) {
  const id = isRegionId(regionId) ? regionId : "uk-eu";
  return cloneBenchmarks(id, env);
}

export function getAllRegionalBenchmarks(env = process.env) {
  return {
    updatedAt: BENCHMARK_UPDATED_AT,
    updatedLabel: "Benchmark updated",
    regions: {
      "uk-eu": cloneBenchmarks("uk-eu", env),
      us: cloneBenchmarks("us", env),
      asia: cloneBenchmarks("asia", env),
      au: cloneBenchmarks("au", env),
    },
  };
}

function defaultVehicleSize(region) {
  return region.vehicleSizes[Math.min(2, region.vehicleSizes.length - 1)].id;
}

function consumptionFor(regionId, vehicleSize, propulsion) {
  const table = CONSUMPTION[regionId] || CONSUMPTION["uk-eu"];
  const row = table[vehicleSize] || Object.values(table)[0];
  return row[propulsion] || row.diesel;
}

function resolveDistance(input, region) {
  if (Number.isFinite(Number(input.distanceKm)) && Number(input.distanceKm) > 0) {
    const distanceKm = Number(input.distanceKm);
    return { distanceKm, distanceMiles: kmToMiles(distanceKm) };
  }
  if (Number.isFinite(Number(input.distanceMiles)) && Number(input.distanceMiles) > 0) {
    const distanceMiles = Number(input.distanceMiles);
    return { distanceKm: milesToKm(distanceMiles), distanceMiles };
  }
  return { distanceKm: 0, distanceMiles: 0 };
}

function mpgToLitresPer100Km(mpg) {
  const n = Number(mpg);
  if (!Number.isFinite(n) || n <= 0) return null;
  return 235.214583 / n;
}

function litresPer100KmToMpg(lPer100) {
  const n = Number(lPer100);
  if (!Number.isFinite(n) || n <= 0) return null;
  return 235.214583 / n;
}

function resolveConsumption(input, regionId, vehicleSize, propulsion) {
  const fallback = consumptionFor(regionId, vehicleSize, propulsion);
  const custom = Number(input.fuelConsumption);
  if (!Number.isFinite(custom) || custom <= 0) {
    return { value: fallback, unit: regionId === "us" && propulsion !== "ev" && propulsion !== "hydrogen" ? (propulsion === "bio-lng" ? "mpdge" : "mpg") : propulsion === "ev" ? "kwhPer100Km" : propulsion === "hydrogen" || propulsion === "bio-lng" ? "kgPer100Km" : "lPer100Km" };
  }
  const unit = String(input.fuelConsumptionUnit || "").toLowerCase();
  if (unit === "mpg" || unit === "mpdge") return { value: custom, unit: unit === "mpdge" ? "mpdge" : "mpg" };
  if (unit === "l/100km" || unit === "lper100km") return { value: custom, unit: "lPer100Km" };
  if (unit === "kwh/100km" || unit === "kwhper100km") return { value: custom, unit: "kwhPer100Km" };
  if (unit === "kg/100km" || unit === "kgper100km") return { value: custom, unit: "kgPer100Km" };
  if (regionId === "us" && propulsion !== "ev" && propulsion !== "hydrogen") return { value: custom, unit: propulsion === "bio-lng" ? "mpdge" : "mpg" };
  if (propulsion === "ev") return { value: custom, unit: "kwhPer100Km" };
  if (propulsion === "hydrogen" || propulsion === "bio-lng") return { value: custom, unit: "kgPer100Km" };
  return { value: custom, unit: "lPer100Km" };
}

function fuelUsed(consumption, distanceKm, distanceMiles) {
  if (consumption.unit === "mpg" || consumption.unit === "mpdge") {
    return distanceMiles / consumption.value;
  }
  return (consumption.value / 100) * distanceKm;
}

function dieselEquivalentLitres(regionId, vehicleSize, distanceKm, distanceMiles) {
  const diesel = consumptionFor(regionId, vehicleSize, "diesel");
  if (regionId === "us") return (distanceMiles / diesel) * 3.785411784;
  return (diesel / 100) * distanceKm;
}

function co2ForPropulsion(propulsion, fuelQuantity, dieselLitres) {
  if (propulsion === "diesel") return { emitted: dieselLitres * DIESEL_CO2_KG_PER_L, saved: 0 };
  const dieselCo2 = dieselLitres * DIESEL_CO2_KG_PER_L;
  let emitted = 0;
  if (propulsion === "hvo") emitted = fuelQuantity * HVO_CO2_KG_PER_L;
  else if (propulsion === "bio-lng") emitted = fuelQuantity * BIO_LNG_CO2_KG_PER_KG;
  else if (propulsion === "ev") emitted = fuelQuantity * EV_CO2_KG_PER_KWH;
  else emitted = fuelQuantity * HYDROGEN_CO2_KG_PER_KG;
  return { emitted, saved: Math.max(0, dieselCo2 - emitted) };
}

function resolveCurrency(region, requested) {
  if (requested && region.currencies.includes(requested)) return requested;
  return region.id === "uk-eu" ? "GBP" : region.defaultCurrency;
}

/**
 * Transparent regional FSC + green-rate calculation.
 * Negative or zero fuel deltas clamp to a zero surcharge.
 *
 * @param {Record<string, any>} [input]
 * @param {NodeJS.ProcessEnv} [env]
 */
export function calculateFuelSurcharge(input = {}, env = process.env) {
  const region = getRegion(input.region);
  const propulsion = isPropulsionId(input.propulsion) ? input.propulsion : "diesel";
  const vehicleSize = input.vehicleSize && (CONSUMPTION[region.id][input.vehicleSize] || region.rateFloors[input.vehicleSize])
    ? input.vehicleSize
    : defaultVehicleSize(region);
  const currency = resolveCurrency(region, input.currency);
  const benchmarks = getRegionalBenchmarks(region.id, env);
  const key = priceKey(region.id, currency);
  const currentFuelPrice = readNumber(input.currentFuelPrice) ?? benchmarks.fuels[propulsion][key] ?? benchmarks.fuels[propulsion][priceKey(region.id, benchmarks.currency)];
  const baseFuelPrice = readNumber(input.baseFuelPrice) ?? benchmarks.baseline[propulsion][key] ?? benchmarks.baseline[propulsion][priceKey(region.id, benchmarks.currency)];
  const { distanceKm, distanceMiles } = resolveDistance(input, region);
  const consumption = resolveConsumption(input, region.id, vehicleSize, propulsion);
  const quantity = fuelUsed(consumption, distanceKm, distanceMiles);
  const fuelDelta = round(currentFuelPrice - baseFuelPrice, 4);
  const positiveDelta = Math.max(0, fuelDelta);
  const surchargeTotal = round(positiveDelta * quantity, 2);
  const distanceUnit = region.id === "us" ? "mi" : region.defaultDistanceUnit;
  const distanceForRate = distanceUnit === "mi" ? Math.max(distanceMiles, 0.1) : Math.max(distanceKm, 0.1);
  const surchargePerDistance = round(surchargeTotal / distanceForRate, 4);
  const baseHaulage = Number.isFinite(Number(input.baseRate))
    ? Number(input.baseRate)
    : Number.isFinite(Number(input.allInRate))
      ? Math.max(0, Number(input.allInRate) - surchargeTotal)
      : 0;
  const allInTotal = round(baseHaulage + surchargeTotal, 2);
  const fscPercent = baseHaulage > 0 ? round((surchargeTotal / baseHaulage) * 100, 2) : (baseFuelPrice > 0 ? round((positiveDelta / baseFuelPrice) * 100, 2) : 0);
  const dieselLitres = dieselEquivalentLitres(region.id, vehicleSize, distanceKm, distanceMiles);
  const co2 = co2ForPropulsion(propulsion, quantity, dieselLitres);
  const propulsionMeta = getPropulsion(propulsion);
  const formula = region.id === "us" && (consumption.unit === "mpg" || consumption.unit === "mpdge")
    ? `max(0, current − base) × (distance miles ÷ ${consumption.unit.toUpperCase()})`
    : `max(0, current − base) × (consumption per 100 km ÷ 100) × distance km`;

  return {
    region: region.id,
    regionLabel: region.label,
    vehicleSize,
    propulsion,
    propulsionLabel: propulsionMeta.label,
    currency,
    distanceKm: round(distanceKm, 2),
    distanceMiles: round(distanceMiles, 2),
    distanceUnit,
    currentFuelPrice: round(currentFuelPrice, 4),
    baseFuelPrice: round(baseFuelPrice, 4),
    fuelUnit: unitLabel(region.id, propulsion, currency),
    fuelDelta,
    positiveFuelDelta: round(positiveDelta, 4),
    fuelConsumption: round(consumption.value, 3),
    fuelConsumptionUnit: consumption.unit,
    fuelQuantity: round(quantity, 3),
    fscPercent,
    surchargePerDistance,
    surchargeTotal,
    baseHaulage: round(baseHaulage, 2),
    allInTotal,
    co2SavedKg: round(co2.saved, 2),
    co2EmittedKg: round(co2.emitted, 2),
    dieselEquivalentLitres: round(dieselLitres, 2),
    clampedNegativeDelta: fuelDelta < 0,
    benchmark: {
      updatedAt: benchmarks.updatedAt,
      updatedLabel: benchmarks.updatedLabel,
      source: benchmarks.source,
      sourceShort: benchmarks.sourceShort,
      liveOverride: Boolean(benchmarks.liveOverride || input.currentFuelPrice),
    },
    formula: {
      expression: formula,
      breakdown: `FSC = max(0, ${round(currentFuelPrice, 4)} − ${round(baseFuelPrice, 4)}) × ${round(quantity, 3)} = ${surchargeTotal} ${currency}. All-in = ${round(baseHaulage, 2)} + ${surchargeTotal} = ${allInTotal} ${currency}.`,
      note: fuelDelta <= 0
        ? "Fuel is at or below the contracted baseline, so the surcharge is clamped to zero."
        : "Only the positive fuel delta above baseline is recovered as FSC.",
    },
    mpgEquivalent: consumption.unit === "lPer100Km" ? round(litresPer100KmToMpg(consumption.value), 2) : null,
    litresPer100KmEquivalent: consumption.unit === "mpg" ? round(mpgToLitresPer100Km(consumption.value), 2) : null,
  };
}

/**
 * Preview FSC for the tracker widget using a representative lane.
 * @param {string} regionId
 * @param {Record<string, any>} [overrides]
 */
export function previewRegionalFsc(regionId, overrides = {}) {
  const region = getRegion(regionId);
  const vehicleSize = overrides.vehicleSize || defaultVehicleSize(region);
  const distanceKm = region.id === "us" ? milesToKm(500) : 500;
  return calculateFuelSurcharge({
    region: region.id,
    vehicleSize,
    propulsion: overrides.propulsion || "diesel",
    distanceKm,
    currency: region.id === "uk-eu" ? "GBP" : region.defaultCurrency,
    baseRate: overrides.baseRate,
    ...overrides,
  });
}
