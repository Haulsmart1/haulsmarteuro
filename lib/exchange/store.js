import { seedWorkspace } from "./seed.js";
import { defaultSettingsForRegion, REGION_STORAGE_KEY, resolveRegion } from "./regions.js";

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
    return { ...seed, ...parsed, region, demo: parsed.demo !== false };
  } catch {
    return { ...seed, settings: defaultSettingsForRegion(region), widgets: defaultWidgets(), demo: true };
  }
}

export function saveExchangeState(state) {
  if (typeof window === "undefined" || !state?.region) return;
  window.localStorage.setItem(`${STATE_KEY}.${state.region}`, JSON.stringify(state));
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
