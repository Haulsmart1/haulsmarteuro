import { parseSearchQuery } from "../../../lib/exchange/searchParser.js";
import { parseFreightIntake } from "../../../lib/exchange/intakeParser.js";
import { suggestMarketRate, rateBreakdown } from "../../../lib/exchange/pricing.js";
import { rankCarriers, rankBackhauls } from "../../../lib/exchange/matching.js";
import { parseComplianceDocument } from "../../../lib/exchange/compliance.js";
import { draftNegotiationReply, translateText } from "../../../lib/exchange/negotiation.js";
import { evaluatePostingGuard } from "../../../lib/exchange/postingGuard.js";
import { validateCounterOffer, acceptCounterOffer, acceptLoad } from "../../../lib/exchange/counterOffer.js";
import { evaluateCarrierQualification, qualificationResponse } from "../../../lib/exchange/qualification.js";
import { inclusionsResponse, validateRateInclusions } from "../../../lib/exchange/rateInclusions.js";
import { calculateLiability } from "../../../lib/exchange/liability.js";
import { estimateRoute } from "../../../lib/exchange/geo.js";
import { enhanceWithLlm } from "../../../lib/exchange/llm.js";
import { seedWorkspace } from "../../../lib/exchange/seed.js";
import { getRegion, isRegionId } from "../../../lib/exchange/regions.js";
import { completeForwarderPost, enforceExchangePaywall, paywallResponse } from "../../../lib/billing/handlers.js";
import { isPaywalledExchangeAction } from "../../../lib/billing/paywall.js";

export const config = { api: { bodyParser: { sizeLimit: "1mb" } } };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const action = String(req.query.action || "");
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const region = isRegionId(body.region) ? body.region : "uk-eu";

  try {
    if (isPaywalledExchangeAction(action)) {
      const gate = await enforceExchangePaywall(req, { action, region, role: body.role });
      if (!gate.result.ok) return res.status(402).json(paywallResponse(gate.result));
      req.billingGate = gate;
    }
    if (action === "list-loads") {
      const seed = seedWorkspace(region);
      return res.status(200).json({ loads: seed.loads, region, demo: true });
    }
    if (action === "list-vehicles") {
      const seed = seedWorkspace(region);
      return res.status(200).json({ vehicles: seed.vehicleOffers, region, demo: true });
    }
    if (action === "parse-search") {
      const result = await enhanceWithLlm(
        `Parse freight search for region ${region}: ${body.text || ""}`,
        () => parseSearchQuery(body.text || "", undefined, region),
      );
      return res.status(200).json(result);
    }
    if (action === "intake") {
      const result = await enhanceWithLlm(
        `Extract a structured freight draft for region ${region}: ${body.text || ""}`,
        () => parseFreightIntake(body.text || "", region),
      );
      return res.status(200).json(result);
    }
    if (action === "price") {
      return res.status(200).json(suggestMarketRate({ ...body, region }));
    }
    if (action === "match") {
      const seed = seedWorkspace(region);
      const load = body.load || seed.loads[0];
      return res.status(200).json({
        carriers: rankCarriers(load, body.carriers || seed.carriers),
        backhauls: rankBackhauls(body.vehicle || seed.vehicleOffers[0], body.loads || seed.loads),
      });
    }
    if (action === "negotiate") {
      if (body.translate) return res.status(200).json(translateText(body.text || "", body.from || "en", body.to || "en"));
      return res.status(200).json(draftNegotiationReply({ ...body, language: body.language || getRegion(region).languages[0] }));
    }
    if (action === "compliance") {
      return res.status(200).json(parseComplianceDocument(body.text || "", body.filename || "", region));
    }
    if (action === "post-load") {
      const guard = evaluatePostingGuard({ ...body, region }, body.settings || { region });
      if (guard.blocked) return res.status(422).json({ error: "Load failed posting guardrails", guard });
      const posted = await completeForwarderPost(req.billingGate?.user, req.billingGate?.account);
      if (!posted.ok) return res.status(402).json({ error: posted.error, code: posted.code, payment_required: true });
      return res.status(200).json({ ok: true, guard, demo: true, load_credits: posted.load_credits, credit_deducted: posted.deducted });
    }
    if (action === "counter-offer" || action === "accept-load") {
      const load = body.load || {};
      const offer = body.offer || body.acceptance || {};
      const inclusions = validateRateInclusions(offer.rateInclusions || body.rateInclusions, load);
      if (!inclusions.ok) return res.status(400).json(inclusionsResponse(inclusions));
      const qualifications = req.billingGate?.account?.qualifications
        || body.carrierQualifications
        || body.qualifications
        || offer.qualifications
        || {};
      const qualification = evaluateCarrierQualification({ ...load, region: load.region || region }, qualifications);
      if (!qualification.ok) return res.status(403).json(qualificationResponse(qualification));
      if (action === "accept-load") {
        const accepted = acceptLoad({ ...load, region: load.region || region }, { ...offer, rateInclusions: inclusions.inclusions, qualifications });
        if (!accepted.ok) return res.status(accepted.code === "QUALIFICATION_REQUIRED" ? 403 : 400).json(accepted);
        return res.status(200).json(accepted);
      }
      const check = validateCounterOffer(
        { ...offer, rateInclusions: inclusions.inclusions, qualifications },
        { ...load, region: load.region || region },
        { qualifications, requireInclusions: true, requireQualification: true },
      );
      if (!check.ok) return res.status(422).json(check);
      if (body.accept) {
        return res.status(200).json(acceptCounterOffer(
          { ...load, region: load.region || region },
          { ...offer, rateInclusions: inclusions.inclusions },
          { qualifications },
        ));
      }
      return res.status(200).json(check);
    }
    if (action === "liability") {
      return res.status(200).json(calculateLiability({ ...body, region }));
    }
    if (action === "route") {
      return res.status(200).json({ ...estimateRoute(body.origin || "", body.destination || ""), region });
    }
    if (action === "rates") {
      return res.status(200).json(rateBreakdown(body.price || 0, body.currency || getRegion(region).defaultCurrency, body.distanceKm || 1));
    }
    return res.status(404).json({ error: "Unknown exchange action" });
  } catch (error) {
    return res.status(400).json({ error: error.message || "Exchange request failed" });
  }
}
