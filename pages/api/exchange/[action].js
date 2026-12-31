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
import { getRegion, isRegionId } from "../../../lib/exchange/regions.js";
import { completeForwarderPost, enforceExchangePaywall, paywallResponse } from "../../../lib/billing/handlers.js";
import { isPaywalledExchangeAction } from "../../../lib/billing/paywall.js";
import { resolveBillingUser } from "../../../lib/billing/identity.js";
import {
  addMessage,
  blockUser,
  demoSeedAllowed,
  demoWorkspace,
  ensureThread,
  getWorkspace,
  insertLoad,
  insertVehicle,
  listLoads,
  listVehicles,
  reportContent,
  saveCounterOffer,
  saveOrder,
  saveWorkspace,
} from "../../../lib/exchange/repository.js";

export const config = { api: { bodyParser: { sizeLimit: "1mb" } } };

async function requireUser(req, res) {
  const user = req.billingGate?.user || await resolveBillingUser(req);
  if (!user) {
    res.status(401).json({ error: "Sign in to use the freight exchange.", code: "AUTH_REQUIRED" });
    return null;
  }
  return user;
}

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
    if (isPaywalledExchangeAction(action) || ["workspace", "save-workspace", "send-message", "report", "block", "publish-vehicle"].includes(action)) {
      const gate = await enforceExchangePaywall(req, { action: isPaywalledExchangeAction(action) ? action : "list-loads", region, role: body.role });
      if (!gate.result.ok) return res.status(402).json(paywallResponse(gate.result));
      req.billingGate = gate;
    }
    if (action === "workspace") {
      const user = await requireUser(req, res);
      if (!user) return;
      if (demoSeedAllowed() && !req.billingGate?.account) {
        return res.status(200).json(demoWorkspace(region));
      }
      const workspace = await getWorkspace(user.id, region);
      return res.status(200).json(workspace);
    }
    if (action === "save-workspace") {
      const user = await requireUser(req, res);
      if (!user) return;
      const workspace = await saveWorkspace(user.id, region, body.workspace || body);
      return res.status(200).json({ ok: true, workspace });
    }
    if (action === "list-loads") {
      const user = req.billingGate?.user;
      const loads = await listLoads(region, user?.id);
      return res.status(200).json({ loads, region, demo: false });
    }
    if (action === "list-vehicles") {
      const user = req.billingGate?.user;
      const vehicles = await listVehicles(region, user?.id);
      return res.status(200).json({ vehicles, region, demo: false });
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
      const loads = body.loads || await listLoads(region, req.billingGate?.user?.id);
      const load = body.load || loads[0] || {};
      return res.status(200).json({
        carriers: rankCarriers(load, body.carriers || []),
        backhauls: rankBackhauls(body.vehicle || {}, loads),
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
      const user = await requireUser(req, res);
      if (!user) return;
      const guard = evaluatePostingGuard({ ...body, region }, body.settings || { region });
      if (guard.blocked) return res.status(422).json({ error: "Load failed posting guardrails", guard });
      const posted = await completeForwarderPost(req.billingGate?.user, req.billingGate?.account);
      if (!posted.ok) return res.status(402).json({ error: posted.error, code: posted.code, payment_required: true });
      const load = await insertLoad({
        ...body,
        region,
        id: body.id,
        status: "open",
        createdAt: new Date().toISOString(),
      }, user.id);
      return res.status(200).json({
        ok: true,
        guard,
        demo: false,
        load,
        load_credits: posted.load_credits,
        credit_deducted: posted.deducted,
      });
    }
    if (action === "publish-vehicle") {
      const user = await requireUser(req, res);
      if (!user) return;
      const vehicle = await insertVehicle({ ...body, region }, user.id);
      return res.status(200).json({ ok: true, vehicle, demo: false });
    }
    if (action === "send-message") {
      const user = await requireUser(req, res);
      if (!user) return;
      const thread = body.threadId
        ? { id: body.threadId }
        : await ensureThread({
          region,
          loadId: body.loadId || "",
          ownerId: user.id,
          counterparty: body.counterparty || "Counterparty",
          counterpartyId: body.counterpartyId,
        });
      const message = await addMessage({ threadId: thread.id, senderId: user.id, text: body.text, from: "you" });
      return res.status(200).json({ ok: true, threadId: thread.id, message });
    }
    if (action === "report") {
      const user = await requireUser(req, res);
      if (!user) return;
      const report = await reportContent({
        reporterId: user.id,
        targetType: body.targetType || "load",
        targetId: body.targetId,
        reason: body.reason,
        details: body.details,
      });
      return res.status(200).json({ ok: true, report });
    }
    if (action === "block") {
      const user = await requireUser(req, res);
      if (!user) return;
      const result = await blockUser({ blockerId: user.id, blockedId: body.blockedId });
      if (!result.ok) return res.status(400).json(result);
      return res.status(200).json(result);
    }
    if (action === "counter-offer" || action === "accept-load") {
      const user = await requireUser(req, res);
      if (!user) return;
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
        await saveOrder({ ...accepted.order, region: load.region || region, loadId: load.id, carrierId: user.id }, user.id);
        return res.status(200).json({ ...accepted, demo: false });
      }
      const check = validateCounterOffer(
        { ...offer, rateInclusions: inclusions.inclusions, qualifications },
        { ...load, region: load.region || region },
        { qualifications, requireInclusions: true, requireQualification: true },
      );
      if (!check.ok) return res.status(422).json(check);
      if (body.accept) {
        const accepted = acceptCounterOffer(
          { ...load, region: load.region || region },
          { ...offer, rateInclusions: inclusions.inclusions },
          { qualifications },
        );
        if (accepted.order) await saveOrder({ ...accepted.order, region: load.region || region, loadId: load.id }, user.id);
        return res.status(200).json(accepted);
      }
      await saveCounterOffer({ ...offer, loadId: load.id, region, rateInclusions: inclusions.inclusions }, user.id);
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
