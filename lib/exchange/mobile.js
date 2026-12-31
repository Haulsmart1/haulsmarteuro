import { REGION_IDS, getRegion, isRegionId } from "./regions.js";

export const APP_MODE_KEY = "haulsmart.exchange.mode";
export const APP_MODES = ["dispatcher", "driver"];
export const MOBILE_BREAKPOINT_PX = 900;
export const PRODUCTION_EXCHANGE_URL = "https://www.haulsmart-europe.com/exchange/";
export const APP_BUNDLE_ID = "com.silverlady.haulsmart";
export const IOS_BUNDLE_ID = "app.haulsmart.ios";
export const ANDROID_APPLICATION_ID = "com.silverlady.haulsmart";
export const APP_URL_SCHEME = "haulsmart";

export const DISPATCHER_TABS = [
  ["dashboard", "Home"],
  ["loads", "Search"],
  ["create-freight", "Create"],
  ["tracking", "Track"],
  ["messenger", "Chat"],
];

export const DRIVER_TABS = [
  ["driver-loads", "Loads"],
  ["driver-status", "Status"],
  ["driver-gps", "GPS"],
  ["driver-docs", "Docs"],
  ["settings", "Alerts"],
];

export const DISPATCHER_MORE = [
  ["orders", "Orders"],
  ["intake", "AI intake"],
  ["compliance", "Compliance OCR"],
  ["vehicles", "Vehicles"],
  ["fleet", "Fleet"],
  ["integrations", "Integrations"],
  ["contractors", "Contractors"],
  ["settings", "Settings"],
];

/** @param {string} [mode] */
export function isAppMode(mode) {
  return APP_MODES.includes(mode);
}

/** @param {string} [mode] */
export function resolveAppMode(mode) {
  return isAppMode(mode) ? mode : "dispatcher";
}

/**
 * @param {number} [width]
 */
export function isMobileViewport(width) {
  const value = Number(width);
  if (!Number.isFinite(value)) return false;
  return value <= MOBILE_BREAKPOINT_PX;
}

/**
 * @param {string} [mode]
 */
export function tabsForMode(mode) {
  return resolveAppMode(mode) === "driver" ? DRIVER_TABS : DISPATCHER_TABS;
}

export function regionSwitcherOptions() {
  return REGION_IDS.map((id) => {
    const region = getRegion(id);
    return { id, label: region.label, shortLabel: region.shortLabel };
  });
}

/**
 * Resolve the Capacitor / native start URL.
 * @param {string} [envUrl]
 */
export function resolveMobileStartUrl(envUrl) {
  const raw = String(envUrl || "").trim();
  if (!raw) return PRODUCTION_EXCHANGE_URL;
  try {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol)) return PRODUCTION_EXCHANGE_URL;
    return url.toString();
  } catch {
    return PRODUCTION_EXCHANGE_URL;
  }
}

/**
 * Map a native deep link onto an exchange path.
 * @param {string} raw
 */
export function parseDeepLink(raw) {
  const value = String(raw || "").trim();
  if (!value) return { path: "/exchange/dashboard/", region: "" };
  try {
    const url = value.includes("://") ? new URL(value) : new URL(value, "https://www.haulsmart-europe.com");
    const schemeOk = url.protocol === "haulsmart:" || url.hostname.endsWith("haulsmart-europe.com") || url.hostname === "localhost";
    if (!schemeOk && url.protocol !== "https:" && url.protocol !== "http:") {
      return { path: "/exchange/dashboard/", region: "" };
    }
    let path = url.pathname || "/exchange/dashboard/";
    if (url.protocol === "haulsmart:") {
      const hostPath = url.hostname ? `/${url.hostname}${url.pathname}` : url.pathname;
      path = hostPath.startsWith("/exchange") ? hostPath : `/exchange${hostPath === "/" ? "/dashboard/" : hostPath}`;
    }
    if (!path.startsWith("/exchange")) path = "/exchange/dashboard/";
    if (!path.endsWith("/")) path += "/";
    const region = url.searchParams.get("region") || "";
    return { path, region: isRegionId(region) ? region : "" };
  } catch {
    return { path: "/exchange/dashboard/", region: "" };
  }
}

/**
 * Safe-area CSS custom properties for the native shell.
 */
export function safeAreaStyle() {
  return {
    paddingTop: "env(safe-area-inset-top)",
    paddingBottom: "env(safe-area-inset-bottom)",
    paddingLeft: "env(safe-area-inset-left)",
    paddingRight: "env(safe-area-inset-right)",
  };
}
