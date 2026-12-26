import { getRegion } from "./regions.js";
import { rateBreakdown, suggestMarketRate } from "./pricing.js";
import { convertMoney, round } from "./units.js";

/**
 * @param {object} offer
 * @param {object} load
 */
export function validateCounterOffer(offer, load) {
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

  const distanceKm = Number(load.distanceKm) || 1;
  let total = price;
  if (offer.priceMode === "per-km") total = price * distanceKm;
  if (offer.priceMode === "per-mile") total = price * (distanceKm / 1.609344);
  const rates = rateBreakdown(total, currency, distanceKm);
  const market = suggestMarketRate({
    region: region.id,
    distanceKm,
    vehicleSize: load.vehicleSize,
    adr: Boolean(load.adr),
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
  };
}

/**
 * @param {object} load
 * @param {object} offer
 */
export function acceptCounterOffer(load, offer) {
  const check = validateCounterOffer(offer, load);
  if (!check.ok) return { ok: false, errors: check.errors };
  const order = {
    id: `ord-${offer.id || Date.now()}`,
    loadId: load.id,
    carrierId: offer.carrierId,
    carrierName: offer.carrierName,
    price: check.total,
    currency: check.currency,
    region: check.region,
    status: "confirmed",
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
      message: `Counter-offer accepted at ${check.total} ${check.currency}. Order ${order.id} confirmed.`,
    },
  };
}
