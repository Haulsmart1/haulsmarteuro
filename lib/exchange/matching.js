import { roadDistanceKm, resolvePlace } from "./geo.js";
import { round } from "./units.js";

/**
 * @param {object} load
 * @param {object[]} carriers
 */
export function rankCarriers(load, carriers) {
  const origin = resolvePlace(load.originPostcode || load.originCity, load.originCountry);
  return (carriers || [])
    .map((carrier) => {
      const base = resolvePlace(carrier.basePostcode || carrier.baseCity, carrier.country);
      const deadheadKm = origin && base ? roadDistanceKm(base, origin) : 250;
      const fit = vehicleFit(load, carrier);
      const trust = Number(carrier.trustScore) || 50;
      const payment = Number(carrier.paymentScore) || 50;
      const score = round(fit * 0.4 + (100 - Math.min(deadheadKm, 400) / 4) * 0.25 + trust * 0.2 + payment * 0.15, 1);
      return {
        ...carrier,
        deadheadKm,
        fit,
        score,
        explanation: `${carrier.name}: vehicle fit ${fit}, ${deadheadKm} km deadhead, trust ${trust}, payment ${payment}.`,
      };
    })
    .sort((a, b) => b.score - a.score);
}

/**
 * @param {object} vehicleOffer
 * @param {object[]} loads
 */
export function rankBackhauls(vehicleOffer, loads) {
  const dest = resolvePlace(vehicleOffer.destPostcode || vehicleOffer.destCity, vehicleOffer.destCountry);
  return (loads || [])
    .map((load) => {
      const origin = resolvePlace(load.originPostcode || load.originCity, load.originCountry);
      const deadheadKm = dest && origin ? roadDistanceKm(dest, origin) : 180;
      const fit = vehicleFit(load, vehicleOffer);
      const margin = Number(load.priceEur || 0) - deadheadKm * 0.4;
      const score = round(fit * 0.45 + (100 - Math.min(deadheadKm, 350) / 3.5) * 0.35 + Math.max(0, margin) / 20, 1);
      return { ...load, deadheadKm, fit, margin: round(margin, 0), score };
    })
    .sort((a, b) => b.score - a.score);
}

function vehicleFit(load, vehicle) {
  let fit = 40;
  if (!load.vehicleSize || !vehicle.vehicleSize || load.vehicleSize === vehicle.vehicleSize) fit += 25;
  if (!load.bodyType || !vehicle.bodyType || load.bodyType === vehicle.bodyType) fit += 20;
  if (!load.propulsion || !vehicle.propulsion || load.propulsion === vehicle.propulsion) fit += 8;
  if (load.adr && !(vehicle.certificates || []).includes("ADR") && !vehicle.adr) fit -= 30;
  else if (load.adr) fit += 10;
  if ((vehicle.capacityT || 24) >= (load.weightT || 0)) fit += 5;
  return Math.max(0, Math.min(100, fit));
}

/**
 * Explainable TransRisk-style score.
 * @param {object} contractor
 */
export function trustRiskScore(contractor) {
  const rating = Number(contractor.rating) || 0;
  const tenureMonths = Number(contractor.tenureMonths) || 0;
  const paymentDays = Number(contractor.avgPaymentDays) || 45;
  const disputes = Number(contractor.disputes) || 0;
  const certificates = (contractor.certificates || []).length;
  const score = Math.max(
    1,
    Math.min(
      99,
      Math.round(rating * 12 + Math.min(tenureMonths, 36) * 0.6 + certificates * 4 - Math.max(0, paymentDays - 30) * 0.7 - disputes * 8),
    ),
  );
  const band = score >= 80 ? "low-risk" : score >= 60 ? "watch" : "high-risk";
  return {
    score,
    band,
    factors: [
      `Rating ${rating.toFixed(1)} / 5`,
      `Tenure ${tenureMonths} months`,
      `Average payment ${paymentDays} days`,
      `${disputes} disputes`,
      `${certificates} certificates on file`,
    ],
  };
}
