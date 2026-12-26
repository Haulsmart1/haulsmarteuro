import { calculateSdrLiability } from "./sdr.js";
import { getRegion } from "./regions.js";
import { kgToLb, round } from "./units.js";

/**
 * Region-aware carrier liability calculator.
 * @param {{ region?: string, grossWeightKg?: number, cargoValue?: number, currency?: string, releasedRatePerLb?: number }} input
 */
export function calculateLiability(input) {
  const region = getRegion(input.region);
  const kg = Number(input.grossWeightKg) || 0;
  if (region.liabilityScheme === "cmr-sdr") {
    return { scheme: "CMR/SDR", region: region.id, ...calculateSdrLiability(kg) };
  }
  if (region.liabilityScheme === "carmack") {
    const lbs = kgToLb(kg);
    const cargoValue = Number(input.cargoValue) || 0;
    const released = Number(input.releasedRatePerLb) || 0;
    const releasedCap = released > 0 ? released * lbs : null;
    return {
      scheme: "Carmack Amendment / BOL",
      region: region.id,
      grossWeightKg: kg,
      grossWeightLb: round(lbs, 1),
      fullValueUsd: round(cargoValue, 2),
      releasedRatePerLb: released || null,
      releasedCapUsd: releasedCap != null ? round(releasedCap, 2) : null,
      payableUsd: releasedCap != null ? round(Math.min(cargoValue || releasedCap, releasedCap), 2) : round(cargoValue, 2),
      notes: "Carmack imposes carrier liability for actual loss unless a released rate is agreed on the BOL.",
    };
  }
  if (region.liabilityScheme === "waybill") {
    const sdr = kg * 2;
    return {
      scheme: "Waybill / B/L (demo SDR 2/kg unless declared value)",
      region: region.id,
      grossWeightKg: kg,
      liabilitySdr: round(sdr, 2),
      declaredValue: Number(input.cargoValue) || null,
      currency: input.currency || region.defaultCurrency,
    };
  }
  return {
    scheme: "NHVR / Chain of Responsibility",
    region: region.id,
    grossWeightKg: kg,
    cargoValueAud: Number(input.cargoValue) || 0,
    corParties: ["consignor", "packer", "loader", "operator", "driver", "scheduler", "consignee"],
    notes: "Australian CoR duties sit with every party who influences the transport task, not only the carrier.",
  };
}
