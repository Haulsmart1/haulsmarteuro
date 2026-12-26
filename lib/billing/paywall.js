import { REGION_IDS } from "./pricing.js";

export const PAYWALL_CODES = {
  ONBOARDING_REQUIRED: "ONBOARDING_REQUIRED",
  REGION_SUBSCRIPTION_REQUIRED: "REGION_SUBSCRIPTION_REQUIRED",
  INSUFFICIENT_LOAD_CREDITS: "INSUFFICIENT_LOAD_CREDITS",
};

const BOARD_ACTIONS = new Set([
  "parse-search",
  "match",
  "post-load",
  "counter-offer",
  "accept-load",
  "list-loads",
  "list-vehicles",
  "negotiate",
]);

export function isPaywalledExchangeAction(action) {
  return BOARD_ACTIONS.has(String(action || ""));
}

function regionIsActive(account, region, subscriptions = []) {
  if (Array.isArray(subscriptions) && subscriptions.length) {
    const row = subscriptions.find((item) => item.region === region);
    if (row) return Boolean(row.active);
  }
  if (!account?.carrier_paid_until || Date.parse(account.carrier_paid_until) <= Date.now()) return false;
  return Array.isArray(account.subscribed_regions) && account.subscribed_regions.includes(region);
}

function resolveRole(account, role) {
  if (role === "carrier" || role === "forwarder") return role;
  if (account?.role === "carrier" || account?.role === "forwarder") return account.role;
  if (Number(account?.load_credits || 0) > 0) return "forwarder";
  if (account?.carrier_paid_until) return "carrier";
  return "carrier";
}

/**
 * @param {{ account?: any, action?: string, region?: string, role?: string, subscriptions?: any[] }} [input]
 */
export function evaluatePaywall(input = {}) {
  const { account, action, region = "uk-eu", role, subscriptions } = input;
  if (!account || !account.onboarding_paid) {
    return {
      ok: false,
      status: 402,
      code: PAYWALL_CODES.ONBOARDING_REQUIRED,
      error: "Pay the one-off onboarding and verification fee before accessing boards or posting.",
    };
  }

  const resolvedRole = resolveRole(account, role);
  const boardAction = isPaywalledExchangeAction(action) || !action;

  if (resolvedRole === "forwarder") {
    if (Number(account.load_credits || 0) < 1) {
      return {
        ok: false,
        status: 402,
        code: PAYWALL_CODES.INSUFFICIENT_LOAD_CREDITS,
        error: "Prepaid load credits are required before posting a load or viewing carrier boards.",
      };
    }
    return { ok: true, status: 200, code: null, role: resolvedRole };
  }

  if (boardAction && !regionIsActive(account, region, subscriptions)) {
    return {
      ok: false,
      status: 402,
      code: PAYWALL_CODES.REGION_SUBSCRIPTION_REQUIRED,
      error: "An active prepaid vehicle subscription is required for this region.",
    };
  }

  return { ok: true, status: 200, code: null, role: resolvedRole };
}

/**
 * @param {any} account
 * @param {string} [region]
 * @param {any[]} [subscriptions]
 */
export function canAccessExchange(account, region, subscriptions) {
  return evaluatePaywall({ account, action: "list-loads", region, subscriptions }).ok;
}

export function publicRegionAccess(account, subscriptions = []) {
  return REGION_IDS.map((region) => ({
    region,
    active: canAccessExchange(account, region, subscriptions)
      && (account?.role === "forwarder" || regionIsActive(account, region, subscriptions)),
  }));
}

export function paywallResponse(result) {
  return {
    error: result.error,
    code: result.code,
    payment_required: true,
  };
}
