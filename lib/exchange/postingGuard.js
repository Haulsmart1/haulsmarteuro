import { DEFAULT_SETTINGS } from "./constants.js";
import { getPropulsion, isPropulsionId } from "./catalog.js";
import { calculateFuelSurcharge } from "./fuelSurcharge.js";
import { defaultSettingsForRegion, getRegion, GREEN_FLEET_PREMIUMS } from "./regions.js";
import { convertMoney, kmToMiles, milesToKm, round } from "./units.js";
import { rateBreakdown } from "./pricing.js";

/**
 * @param {Record<string, any>} [settings]
 */
export function normalizeSettings(settings = {}) {
  const regionId = settings.region || "uk-eu";
  const regional = defaultSettingsForRegion(regionId);
  return {
    ...DEFAULT_SETTINGS,
    ...regional,
    ...settings,
    region: regionId,
    rateFloors: {
      ...regional.rateFloors,
      ...(settings.rateFloors || {}),
    },
    greenFleetPremiums: {
      ...GREEN_FLEET_PREMIUMS,
      ...(regional.greenFleetPremiums || {}),
      ...(settings.greenFleetPremiums || {}),
    },
  };
}

/**
 * @param {{
 *   distanceKm?: number,
 *   distanceMiles?: number,
 *   vehicleSize?: string,
 *   price?: number,
 *   currency?: string,
 *   priceMode?: 'haulage'|'ton',
 *   weightT?: number,
 *   region?: string,
 *   propulsion?: string,
 *   currentFuelPrice?: number,
 *   baseFuelPrice?: number,
 *   fuelConsumption?: number,
 *   adr?: boolean,
 *   adrClass?: string,
 * }} load
 * @param {Record<string, any>} [settings]
 */
export function evaluatePostingGuard(load, settings) {
  const region = getRegion(load.region || settings?.region);
  const cfg = normalizeSettings({ region: region.id, ...(settings || {}) });
  const distanceKm = Number.isFinite(load.distanceKm)
    ? Number(load.distanceKm)
    : milesToKm(Number(load.distanceMiles) || 0);
  const distanceMiles = kmToMiles(distanceKm);
  const vehicleSize = load.vehicleSize || region.vehicleSizes[0].id;
  const propulsion = isPropulsionId(load.propulsion) ? load.propulsion : "diesel";
  const floor = cfg.rateFloors[vehicleSize] || Object.values(cfg.rateFloors)[0];
  const currency = load.currency || region.defaultCurrency;
  let price = Number(load.price) || 0;
  if (load.priceMode === "ton") price *= Number(load.weightT) || 0;

  const minKm = Number(cfg.minDistanceKm);
  const minMiles = Number(cfg.minDistanceMiles);
  const enforceMiles = region.distanceUnits.includes("mi") && !region.distanceUnits.includes("km")
    ? distanceMiles + 1e-9 >= minMiles
    : region.distanceUnits.includes("km") && !region.distanceUnits.includes("mi")
      ? distanceKm + 1e-9 >= minKm
      : distanceKm + 1e-9 >= minKm && distanceMiles + 1e-9 >= minMiles;
  const distanceOk = enforceMiles;

  const rates = rateBreakdown(price, currency, Math.max(distanceKm, 0.1));
  const dieselFloorPrice = minimumPrice(floor, region, distanceKm, distanceMiles, currency);
  const premium = Number(cfg.greenFleetPremiums[propulsion] || 0);
  const baseFloorPrice = round(dieselFloorPrice * (1 + premium), 2);
  const fsc = calculateFuelSurcharge({
    region: region.id,
    vehicleSize,
    propulsion,
    distanceKm,
    distanceMiles,
    currency,
    currentFuelPrice: load.currentFuelPrice,
    baseFuelPrice: load.baseFuelPrice,
    fuelConsumption: load.fuelConsumption,
  });
  const fuelSurcharge = Math.max(0, Number(fsc.surchargeTotal) || 0);
  const minPrice = round(baseFloorPrice + fuelSurcharge, 2);
  const rateOk = price + 1e-9 >= minPrice;
  const liveRate = liveRateLabel(rates, region, price, distanceMiles);
  const propulsionMeta = getPropulsion(propulsion);

  const issues = [];
  if (!distanceOk) {
    issues.push({
      code: "MIN_DISTANCE",
      message: `Route distance ${round(distanceKm, 1)} km / ${round(distanceMiles, 1)} mi is below the ${region.label} minimum of ${minKm} km / ${minMiles} mi.`,
    });
  }
  if (!rateOk) {
    issues.push({
      code: premium > 0 ? "GREEN_FLEET_FLOOR" : "RATE_FLOOR",
      message: `Posted rate ${liveRate} is below the ${vehicleSize} ${propulsionMeta.shortLabel} floor. Base floor ${baseFloorPrice} ${currency} + Fuel surcharge ${fuelSurcharge} ${currency} = Effective minimum ${minPrice} ${currency}.`,
    });
  }

  const blocked = cfg.enforceMode === "block" && issues.length > 0;
  return {
    ok: issues.length === 0,
    blocked,
    flagged: issues.length > 0,
    enforceMode: cfg.enforceMode,
    region: region.id,
    distanceKm: round(distanceKm, 2),
    distanceMiles: round(distanceMiles, 2),
    minDistanceKm: minKm,
    minDistanceMiles: minMiles,
    vehicleSize,
    propulsion,
    rates,
    floor,
    dieselFloorPrice,
    greenFleetPremium: premium,
    baseFloorPrice,
    fuelSurcharge,
    minPrice,
    liveRate,
    currency,
    fsc,
    breakdown: `Base floor ${baseFloorPrice} ${currency} + Fuel surcharge ${fuelSurcharge} ${currency} = Effective minimum ${minPrice} ${currency}`,
    issues,
  };
}

function minimumPrice(floor, region, distanceKm, distanceMiles, currency) {
  if (region.id === "us") {
    const usd = round((floor.usdPerMile || floor.amountPerDistance) * distanceMiles, 2);
    return currency === "USD" ? usd : round(convertMoney(usd, "USD", currency), 2);
  }
  if (region.id === "au") {
    const aud = round((floor.audPerKm || floor.amountPerDistance) * distanceKm, 2);
    return currency === "AUD" ? aud : round(convertMoney(aud, "AUD", currency), 2);
  }
  if (region.id === "asia") {
    const usd = round((floor.usdPerKm || floor.amountPerDistance) * distanceKm, 2);
    return currency === "USD" ? usd : round(convertMoney(usd, "USD", currency), 2);
  }
  const eur = round((floor.eurPerKm || floor.amountPerDistance) * distanceKm, 2);
  const gbp = round((floor.gbpPerMile || 0) * distanceMiles, 2);
  if (currency === "GBP") return gbp;
  if (currency === "PLN") return round(convertMoney(eur, "EUR", "PLN"), 2);
  return eur;
}

function liveRateLabel(rates, region, price, distanceMiles) {
  if (region.id === "us") {
    const precise = rates.usdPerMile < 0.01 && price > 0 ? (price / Math.max(distanceMiles, 0.1)).toFixed(4) : rates.usdPerMile;
    return `${precise} $/mile`;
  }
  if (region.id === "au") return `${rates.audPerKm} A$/km`;
  if (region.id === "asia") return `${rates.usdPerKm} $/km`;
  return `${rates.eurPerKm} €/km · ${rates.gbpPerMile} £/mile`;
}
