/** @typedef {'uk-eu'|'us'|'asia'|'au'} RegionId */
/** @typedef {'GBP'|'EUR'|'USD'|'AUD'} DisplayCurrency */

export const COMPANY_LEGAL = "Silver Lady Holdings Limited";
export const COMPANY_VAT = "GB 495 6396 30";
export const COMPANY_ACCOUNTS_EMAIL = "accounts@silverlady.group";
export const UK_VAT_RATE = 0.2;
export const ONBOARDING_GBP = 60;
export const GLOBAL_PASS_GBP = 49;
export const EXTRA_REGION_UPLIFT = 0.5;
export const CARRIER_PERIOD_DAYS = 30;

export const REGION_IDS = ["uk-eu", "us", "asia", "au"];

export const REGION_DISPLAY = {
  "uk-eu": { label: "UK & Europe", currencies: ["GBP", "EUR"] },
  us: { label: "United States", currencies: ["USD"] },
  asia: { label: "Asia", currencies: ["USD"] },
  au: { label: "Australia", currencies: ["AUD"] },
};

/** Display equivalents derived from the published onboarding prices. */
export const DISPLAY_RATES = {
  GBP: 1,
  EUR: 69 / 60,
  USD: 79 / 60,
  AUD: 119 / 60,
};

export const ONBOARDING_DISPLAY = {
  GBP: 60,
  EUR: 69,
  USD: 79,
  AUD: 119,
};

export const FORWARDER_PACKS = {
  10: { loads: 10, gbp: 25, perLoadGbp: 2.5, label: "Pay-as-you-go 10-load top-up" },
  25: { loads: 25, gbp: 50, perLoadGbp: 2, label: "25-load pack" },
  100: { loads: 100, gbp: 150, perLoadGbp: 1.5, label: "100-load pack" },
  500: { loads: 500, gbp: 500, perLoadGbp: 1, label: "500-load pack" },
};

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function gbpToMinor(gbp) {
  return Math.round(roundMoney(gbp) * 100);
}

export function applyUkVat(exVatGbp, ukVat) {
  const net = roundMoney(exVatGbp);
  const vat = ukVat ? roundMoney(net * UK_VAT_RATE) : 0;
  return { exVatGbp: net, vatGbp: vat, incVatGbp: roundMoney(net + vat), ukVat: Boolean(ukVat) };
}

export function displayAmount(gbp, currency) {
  const rate = DISPLAY_RATES[currency] || 1;
  return roundMoney(Number(gbp) * rate);
}

export function regionalDisplays(gbp) {
  return {
    GBP: displayAmount(gbp, "GBP"),
    EUR: displayAmount(gbp, "EUR"),
    USD: displayAmount(gbp, "USD"),
    AUD: displayAmount(gbp, "AUD"),
  };
}

export function carrierTierRateGbp(vehicleCount) {
  const count = Math.max(1, Math.floor(Number(vehicleCount) || 1));
  if (count <= 5) return 29;
  if (count <= 15) return 24;
  return 19;
}

export function carrierTierLabel(vehicleCount) {
  const count = Math.max(1, Math.floor(Number(vehicleCount) || 1));
  if (count <= 5) return "1–5 vehicles";
  if (count <= 15) return "6–15 vehicles";
  return "16+ vehicles";
}

function uniqueRegions(regions) {
  const list = Array.isArray(regions) ? regions : [];
  return [...new Set(list.filter((id) => REGION_IDS.includes(id)))];
}

export function quoteOnboarding({ ukVat = false, region = "uk-eu" } = {}) {
  const vat = applyUkVat(ONBOARDING_GBP, ukVat);
  return {
    kind: "onboarding",
    role: null,
    region,
    description: "One-off onboarding and verification fee",
    vehicleCount: 0,
    regions: [],
    loads: 0,
    ...vat,
    chargeMinor: gbpToMinor(vat.incVatGbp),
    currency: "GBP",
    display: {
      ...ONBOARDING_DISPLAY,
      GBP_INC_VAT: applyUkVat(ONBOARDING_GBP, true).incVatGbp,
    },
  };
}

export function quoteCarrier({
  vehicleCount = 1,
  regions = ["uk-eu"],
  globalPass = false,
  ukVat = false,
} = {}) {
  const count = Math.max(1, Math.floor(Number(vehicleCount) || 1));
  const selected = uniqueRegions(regions);
  const useGlobalPass = Boolean(globalPass) || selected.length === 4;
  const billedRegions = useGlobalPass ? [...REGION_IDS] : selected.length ? selected : ["uk-eu"];
  const tierRate = carrierTierRateGbp(count);
  const extraRegions = useGlobalPass ? 0 : Math.max(0, billedRegions.length - 1);
  const perVehicleGbp = useGlobalPass
    ? GLOBAL_PASS_GBP
    : roundMoney(tierRate * (1 + EXTRA_REGION_UPLIFT * extraRegions));
  const exVatGbp = roundMoney(perVehicleGbp * count);
  const vat = applyUkVat(exVatGbp, ukVat);
  return {
    kind: "carrier_subscription",
    role: "carrier",
    description: useGlobalPass
      ? `Carrier Global Pass · ${count} vehicle${count === 1 ? "" : "s"} · 1 month`
      : `Carrier subscription · ${count} vehicle${count === 1 ? "" : "s"} · ${billedRegions.join(", ")} · 1 month`,
    vehicleCount: count,
    regions: billedRegions,
    globalPass: useGlobalPass,
    extraRegions,
    tierRateGbp: tierRate,
    tierLabel: carrierTierLabel(count),
    perVehicleGbp,
    loads: 0,
    ...vat,
    chargeMinor: gbpToMinor(vat.incVatGbp),
    currency: "GBP",
    display: regionalDisplays(vat.exVatGbp),
    displayIncVat: regionalDisplays(vat.incVatGbp),
  };
}

export function quoteForwarder({ pack = 10, ukVat = false } = {}) {
  const loads = Number(pack);
  const selected = FORWARDER_PACKS[loads];
  if (!selected) {
    throw new Error("Choose a 10, 25, 100 or 500 load pack.");
  }
  const vat = applyUkVat(selected.gbp, ukVat);
  return {
    kind: "forwarder_credits",
    role: "forwarder",
    description: `${selected.label} · ${selected.loads} prepaid load credits`,
    vehicleCount: 0,
    regions: [],
    loads: selected.loads,
    perLoadGbp: selected.perLoadGbp,
    pack: selected.loads,
    ...vat,
    chargeMinor: gbpToMinor(vat.incVatGbp),
    currency: "GBP",
    display: regionalDisplays(vat.exVatGbp),
    displayIncVat: regionalDisplays(vat.incVatGbp),
  };
}

export function quoteCheckout(input = {}) {
  const kind = String(input.kind || "");
  if (kind === "onboarding") return quoteOnboarding(input);
  if (kind === "carrier_subscription") return quoteCarrier(input);
  if (kind === "forwarder_credits") return quoteForwarder(input);
  throw new Error("Unknown checkout kind.");
}

export function formatGbp(value) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(value);
}

export function formatDisplay(value, currency) {
  return new Intl.NumberFormat(currency === "GBP" ? "en-GB" : currency === "EUR" ? "en-IE" : currency === "AUD" ? "en-AU" : "en-US", {
    style: "currency",
    currency,
  }).format(value);
}
