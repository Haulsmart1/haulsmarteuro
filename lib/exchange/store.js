import { seedWorkspace } from "./seed.js";
import { defaultSettingsForRegion, REGION_STORAGE_KEY, resolveRegion } from "./regions.js";
import { APP_MODE_KEY, resolveAppMode } from "./mobile.js";
import { DEFAULT_PUSH_PREFS, normalizePushPrefs } from "./pushRegister.js";

const STATE_KEY = "haulsmart.exchange.state";

export function loadRegionPreference(queryRegion) {
  if (typeof window === "undefined") return resolveRegion({ queryRegion });
  return resolveRegion({
    queryRegion,
    storedRegion: window.localStorage.getItem(REGION_STORAGE_KEY) || "",
  });
}

export function saveRegionPreference(region) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(REGION_STORAGE_KEY, region);
}

export function loadExchangeState(region) {
  const seed = seedWorkspace(region);
  if (typeof window === "undefined") {
    return { ...seed, settings: defaultSettingsForRegion(region), widgets: defaultWidgets(), demo: true };
  }
  try {
    const raw = window.localStorage.getItem(`${STATE_KEY}.${region}`);
    if (!raw) return { ...seed, settings: defaultSettingsForRegion(region), widgets: defaultWidgets(), demo: true };
    const parsed = JSON.parse(raw);
    return {
      ...seed,
      ...parsed,
      region,
      assignments: parsed.assignments || seed.assignments,
      fleetVehicles: parsed.fleetVehicles || seed.fleetVehicles,
      drivers: parsed.drivers || seed.drivers,
      vehicleDriverLinks: parsed.vehicleDriverLinks || seed.vehicleDriverLinks,
      invoices: parsed.invoices || seed.invoices || [],
      epods: parsed.epods || seed.epods || [],
      carrierQualifications: parsed.carrierQualifications || seed.carrierQualifications,
      notificationPrefs: normalizePushPrefs(parsed.notificationPrefs || seed.notificationPrefs || DEFAULT_PUSH_PREFS),
      demo: parsed.demo !== false,
    };
  } catch {
    return { ...seed, settings: defaultSettingsForRegion(region), widgets: defaultWidgets(), demo: true };
  }
}

export function saveExchangeState(state) {
  if (typeof window === "undefined" || !state?.region) return;
  window.localStorage.setItem(`${STATE_KEY}.${state.region}`, JSON.stringify(state));
}

export function loadAppMode() {
  if (typeof window === "undefined") return "dispatcher";
  return resolveAppMode(window.localStorage.getItem(APP_MODE_KEY) || "");
}

export function saveAppMode(mode) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(APP_MODE_KEY, resolveAppMode(mode));
}

export function defaultWidgets() {
  return {
    agedOffers: true,
    fx: true,
    ratings: true,
    unrated: true,
    schedule: true,
    topCarriers: true,
    liability: true,
  };
}
