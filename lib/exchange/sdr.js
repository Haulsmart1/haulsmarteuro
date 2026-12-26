import { FX, SDR_PER_KG } from "./constants.js";
import { round } from "./units.js";

/**
 * CMR/SDR carrier liability: 8.33 SDR per kg of gross weight.
 * @param {number} grossWeightKg
 * @param {{ sdrEur?: number, sdrGbp?: number }} [rates]
 */
export function calculateSdrLiability(grossWeightKg, rates = {}) {
  const kg = Number(grossWeightKg);
  if (!Number.isFinite(kg) || kg < 0) {
    throw new Error("Gross weight must be a non-negative number of kilograms");
  }
  const sdrEur = rates.sdrEur ?? FX.SDREUR;
  const sdrGbp = rates.sdrGbp ?? FX.SDRGBP;
  const sdr = kg * SDR_PER_KG;
  return {
    grossWeightKg: kg,
    sdrPerKg: SDR_PER_KG,
    liabilitySdr: round(sdr, 2),
    liabilityEur: round(sdr * sdrEur, 2),
    liabilityGbp: round(sdr * sdrGbp, 2),
    rates: { sdrEur, sdrGbp, asOf: FX.asOf },
  };
}
