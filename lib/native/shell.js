export const NATIVE_UA_TOKEN = "HaulSmartNative";
export const NATIVE_CLIENT_HEADER = "x-haulsmart-client";
export const NATIVE_COOKIE = "hs_native_shell";

const BILLING_PATHS = [
  "/billing",
  "/billing/",
];

export function nativeUserAgent(ua = "") {
  return String(ua || "").includes(NATIVE_UA_TOKEN);
}

export function nativeClientHeader(headers = {}) {
  const value = headers[NATIVE_CLIENT_HEADER] || headers["X-HaulSmart-Client"] || "";
  return String(value).toLowerCase() === "native";
}

export function nativeCookie(cookieHeader = "") {
  return String(cookieHeader || "").split(";").some((part) => part.trim() === `${NATIVE_COOKIE}=1`);
}

/**
 * Detect the installed HaulSmart shell from a Node request.
 * User-Agent is set by Capacitor; the header/cookie cover in-app navigations.
 * @param {{ headers?: Record<string, string | string[] | undefined> }} [req]
 */
export function isNativeShellRequest(req = {}) {
  const headers = req.headers || {};
  const ua = String(headers["user-agent"] || headers["User-Agent"] || "");
  return nativeUserAgent(ua) || nativeClientHeader(headers) || nativeCookie(String(headers.cookie || headers.Cookie || ""));
}

export function isBillingPath(pathname = "") {
  const path = String(pathname || "").split("?")[0];
  return BILLING_PATHS.includes(path) || path.startsWith("/billing/");
}

export function isNativeAppClient() {
  if (typeof window === "undefined") return false;
  if (window.Capacitor?.isNativePlatform?.()) return true;
  if (nativeUserAgent(window.navigator?.userAgent || "")) return true;
  try {
    if (window.sessionStorage?.getItem(NATIVE_COOKIE) === "1") return true;
  } catch {
    // Ignore storage access errors in restricted WebViews.
  }
  return false;
}

export function markNativeShellClient() {
  if (typeof window === "undefined") return;
  if (!isNativeAppClient() && !window.Capacitor?.isNativePlatform?.()) return;
  try {
    window.sessionStorage?.setItem(NATIVE_COOKIE, "1");
  } catch {
    // Ignore storage access errors in restricted WebViews.
  }
  document.cookie = `${NATIVE_COOKIE}=1; path=/; SameSite=Lax`;
  document.documentElement.dataset.nativeShell = "1";
}

export function nativeFetchHeaders(token) {
  /** @type {Record<string, string>} */
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (isNativeAppClient()) headers["X-HaulSmart-Client"] = "native";
  return headers;
}

export const NATIVE_INACTIVE_MESSAGE = "This account is not active yet.";
