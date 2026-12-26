import { getRegion } from "./regions.js";
import { rateBreakdown, specialistCounterOfferPreset, suggestMarketRate } from "./pricing.js";
import { convertMoney, round } from "./units.js";
import { evaluateCarrierQualification } from "./qualification.js";
import { summarizeRateInclusions, validateRateInclusions } from "./rateInclusions.js";

/**
 * @param {object} offer
 * @param {object} load
 * @param {{ qualifications?: object, requireInclusions?: boolean, requireQualification?: boolean }} [options]
 */
export function validateCounterOffer(offer, load, options = {}) {
  const region = getRegion(load.region || offer.region);
  const errors = [];
  const price = Number(offer.price);
  if (!Number.isFinite(price) || price <= 0) errors.push("Enter a proposed total price or rate.");
  const currency = offer.currency || load.currency || region.defaultCurrency;
  if (!region.currencies.includes(currency)) {
    errors.push(`Currency must be one of ${region.currencies.join(", ")} for ${region.label}.`);
  }
  const validUntil = offer.validUntil ? new Date(offer.validUntil) : null;
  if (offer.validUntil && Number.isNaN(validUntil.getTime())) errors.push("Offer validity timer is invalid.");
  if (validUntil && validUntil.getTime() < Date.now() - 1000) errors.push("This counter-offer has already expired.");
  if (load.allowCounterOffers === false) errors.push("Counter-offers are disabled on this load.");

  const inclusionsCheck = validateRateInclusions(offer.rateInclusions, load);
  if (options.requireInclusions !== false && !inclusionsCheck.ok) {
    errors.push(inclusionsCheck.error);
  }

  const qualification = evaluateCarrierQualification(
    { ...load, region: region.id },
    options.qualifications || offer.qualifications || {},
  );
  if (options.requireQualification && !qualification.ok) {
    errors.push(qualification.reasons[0]?.message || "Carrier is not qualified for this load.");
  }

  const distanceKm = Number(load.distanceKm) || 1;
  let total = price;
  if (offer.priceMode === "per-km") total = price * distanceKm;
  if (offer.priceMode === "per-mile") total = price * (distanceKm / 1.609344);
  const rates = rateBreakdown(total, currency, distanceKm);
  const market = suggestMarketRate({
    region: region.id,
    distanceKm,
    vehicleSize: load.vehicleSize,
    propulsion: load.propulsion,
    bodyType: load.bodyType,
    equipment: load.equipment,
    adr: Boolean(load.adr),
    adrClass: load.adrClass,
    reefer: String(load.bodyType || "").includes("reefer"),
    weightT: load.weightT,
    crossBorder: load.originCountry !== load.destCountry,
  });
  const posted = Number(load.price) || market.haulage;
  const offerInLoadCurrency = convertMoney(total, currency, load.currency || region.defaultCurrency);
  const deltaPct = posted ? round(((offerInLoadCurrency - posted) / posted) * 100, 1) : 0;
  let recommendation = "review";
  if (offerInLoadCurrency <= market.bands.fair && (offer.trustScore || 70) >= 70) recommendation = "accept";
  else if (offerInLoadCurrency > market.bands.high) recommendation = "counter-back";
  else if ((offer.trustScore || 70) < 55) recommendation = "decline";
  const preset = specialistCounterOfferPreset(load);
  const aboveBaseMileage = offerInLoadCurrency + 1e-9 >= (market.baseRate || posted);

  return {
    ok: errors.length === 0,
    errors,
    region: region.id,
    total: round(total, 2),
    currency,
    rates,
    market,
    posted,
    deltaPct,
    recommendation,
    expired: Boolean(validUntil && validUntil.getTime() < Date.now()),
    inclusions: inclusionsCheck.ok ? inclusionsCheck.inclusions : null,
    inclusionsSummary: inclusionsCheck.ok ? inclusionsCheck.summary : "",
    inclusionsCheck,
    qualification,
    specialistPreset: preset,
    aboveBaseMileage,
    ferryHighlight: inclusionsCheck.ferryHighlight,
  };
}

/**
 * @param {object} load
 * @param {object} offer
 * @param {{ qualifications?: object }} [options]
 */
export function acceptCounterOffer(load, offer, options = {}) {
  const check = validateCounterOffer(offer, load, { ...options, requireInclusions: true });
  if (!check.ok) {
    return {
      ok: false,
      errors: check.errors,
      code: check.inclusionsCheck?.ok === false ? check.inclusionsCheck.code : check.qualification?.ok === false ? check.qualification.code : null,
    };
  }
  const order = {
    id: `ord-${offer.id || Date.now()}`,
    loadId: load.id,
    carrierId: offer.carrierId,
    carrierName: offer.carrierName,
    price: check.total,
    currency: check.currency,
    region: check.region,
    status: "confirmed",
    rateInclusions: check.inclusions,
    inclusionsSummary: check.inclusionsSummary || summarizeRateInclusions(offer.rateInclusions, load),
    milestones: ["confirmed", "assigned", "loading", "in-transit", "delivered", "invoiced"],
    createdAt: new Date().toISOString(),
  };
  return {
    ok: true,
    order,
    event: {
      type: "counter-offer-accepted",
      loadId: load.id,
      offerId: offer.id,
      message: `Counter-offer accepted at ${check.total} ${check.currency}. ${order.inclusionsSummary} Order ${order.id} confirmed.`,
    },
  };
}

/**
 * Direct job acceptance by a carrier at the posted rate.
 * @param {object} load
 * @param {object} acceptance
 */
export function acceptLoad(load, acceptance = {}) {
  const inclusionsCheck = validateRateInclusions(acceptance.rateInclusions, load);
  if (!inclusionsCheck.ok) {
    return { ok: false, errors: [inclusionsCheck.error], code: inclusionsCheck.code };
  }
  const qualification = evaluateCarrierQualification(load, acceptance.qualifications || {});
  if (acceptance.requireQualification && !qualification.ok) {
    return { ok: false, errors: qualification.reasons.map((reason) => reason.message), code: qualification.code, qualification };
  }
  const order = {
    id: `ord-accept-${load.id || Date.now()}`,
    loadId: load.id,
    carrierId: acceptance.carrierId,
    carrierName: acceptance.carrierName || "Carrier",
    price: Number(acceptance.price || load.price) || 0,
    currency: acceptance.currency || load.currency,
    region: load.region,
    status: "confirmed",
    rateInclusions: inclusionsCheck.inclusions,
    inclusionsSummary: inclusionsCheck.summary,
    milestones: ["confirmed", "assigned", "loading", "in-transit", "delivered", "invoiced"],
    createdAt: new Date().toISOString(),
  };
  return { ok: true, order, qualification };
}
