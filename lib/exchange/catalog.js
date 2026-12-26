/** @typedef {'diesel'|'hvo'|'bio-lng'|'ev'|'hydrogen'} PropulsionId */
/** @typedef {'standard'|'high-security'} AdrLeague */

export const PROPULSION_IDS = ["diesel", "hvo", "bio-lng", "ev", "hydrogen"];

export const PROPULSION_TYPES = [
  { id: "diesel", label: "Standard Diesel", shortLabel: "Diesel", co2Reduction: 0, green: false },
  { id: "hvo", label: "HVO100 Renewable Diesel", shortLabel: "HVO", co2Reduction: 0.88, green: true },
  { id: "bio-lng", label: "Bio-LNG", shortLabel: "Bio-LNG", co2Reduction: 0.8, green: true },
  { id: "ev", label: "Battery Electric / Zero-Emission", shortLabel: "EV", co2Reduction: 0.95, green: true },
  { id: "hydrogen", label: "Hydrogen Fuel Cell", shortLabel: "Hydrogen", co2Reduction: 1, green: true },
];

export const CATALOG_GROUPS = [
  { id: "vans-rigids", label: "Vans & Rigids" },
  { id: "standard-trailers", label: "Standard & High-Cube Trailers" },
  { id: "flatbeds-heavy", label: "Flatbeds, Open & Heavy Haulage" },
  { id: "bulk-agri-waste", label: "Bulk, Agricultural & Waste" },
  { id: "tankers", label: "Tankers" },
  { id: "intermodal", label: "Intermodal & Containers" },
  { id: "specialist", label: "Vehicles, Plant & Specialist" },
];

/**
 * Comprehensive trailer / van / equipment catalog.
 * `kind` is body (selectable as bodyType) or equipment (selectable extra kit).
 * Specialist items carry a supplement RANGE, never a locked single price.
 */
export const EQUIPMENT_CATALOG = [
  { id: "small-van", label: "Small Van", group: "vans-rigids", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "panel-van-swb", label: "SWB Panel Van", group: "vans-rigids", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "panel-van-mwb", label: "MWB Panel Van", group: "vans-rigids", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "panel-van-lwb", label: "LWB Panel Van", group: "vans-rigids", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "luton-box-van", label: "Luton / Box Van", group: "vans-rigids", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "luton-box-van-tail-lift", label: "Luton / Box Van with tail-lift", group: "vans-rigids", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "box-7-5t", label: "7.5t Box / Curtainsider", group: "vans-rigids", kind: "body", regions: ["uk-eu", "asia", "au"] },
  { id: "rigid-18t", label: "18t Rigid", group: "vans-rigids", kind: "body", regions: ["uk-eu", "asia", "au"] },
  { id: "rigid-26t", label: "26t Rigid", group: "vans-rigids", kind: "body", regions: ["uk-eu", "asia", "au"] },
  { id: "reefer-van-rigid", label: "Refrigerated Van / Rigid", group: "vans-rigids", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "reefer" },
  { id: "van", label: "Van", group: "vans-rigids", kind: "body", regions: ["uk-eu"] },
  { id: "rigid", label: "Rigid", group: "vans-rigids", kind: "body", regions: ["uk-eu", "au"] },
  { id: "box", label: "Box", group: "vans-rigids", kind: "body", regions: ["uk-eu", "us", "asia"] },
  { id: "sprinter", label: "Sprinter Van", group: "vans-rigids", kind: "body", regions: ["us"] },
  { id: "hotshot", label: "Hotshot", group: "vans-rigids", kind: "body", regions: ["us"] },

  { id: "curtainsider", label: "13.6m Curtainsider (Tautliner)", group: "standard-trailers", kind: "body", regions: ["uk-eu", "asia", "au"] },
  { id: "mega", label: "Mega Trailer (3m internal)", group: "standard-trailers", kind: "body", regions: ["uk-eu", "asia", "au"] },
  { id: "double-deck", label: "Double-Deck Trailer", group: "standard-trailers", kind: "body", regions: ["uk-eu", "au"] },
  { id: "box-trailer", label: "Box Trailer / Dry Van", group: "standard-trailers", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "dry-van", label: "53' Dry Van", group: "standard-trailers", kind: "body", regions: ["us"] },
  { id: "reefer", label: "Reefer / Dual-Temp / Multi-Temp", group: "standard-trailers", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "reefer" },
  { id: "isotherm", label: "Isotherm", group: "standard-trailers", kind: "body", regions: ["uk-eu", "asia", "au"] },
  { id: "meat-hanging", label: "Meat-Hanging Reefer", group: "standard-trailers", kind: "body", regions: ["uk-eu", "asia", "au"], specialist: "reefer" },
  { id: "swap-body", label: "Swap Body / BDF", group: "standard-trailers", kind: "body", regions: ["uk-eu", "asia"] },
  { id: "road-train", label: "Road Train (Double/Triple)", group: "standard-trailers", kind: "body", regions: ["au"] },
  { id: "b-double", label: "B-Double", group: "standard-trailers", kind: "body", regions: ["au"] },
  { id: "wing-van", label: "Wing Van", group: "standard-trailers", kind: "body", regions: ["asia"] },
  { id: "semi", label: "Semi", group: "standard-trailers", kind: "body", regions: ["au"] },
  { id: "mezzanine", label: "Mezzanine", group: "standard-trailers", kind: "body", regions: ["au"] },

  { id: "flatbed", label: "Flatbed / Platform", group: "flatbeds-heavy", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "flatbed" },
  { id: "flat-top", label: "Flat-top", group: "flatbeds-heavy", kind: "body", regions: ["au"], specialist: "flatbed" },
  { id: "step-deck", label: "Step-Deck / Drop-Deck", group: "flatbeds-heavy", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "flatbed" },
  { id: "low-loader", label: "Low Loader / Lowboy / RGN", group: "flatbeds-heavy", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "low-loader" },
  { id: "rgn", label: "RGN (Removable Gooseneck)", group: "flatbeds-heavy", kind: "body", regions: ["us"], specialist: "low-loader" },
  { id: "extendable", label: "Extendable / Trombone Trailer", group: "flatbeds-heavy", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "heavy-haulage" },
  { id: "heavy-haulage", label: "Multi-Axle Heavy Haulage / STGO (Cat 1/2/3)", group: "flatbeds-heavy", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "heavy-haulage" },
  { id: "conestoga", label: "Conestoga / Sliding-Tarp", group: "flatbeds-heavy", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "flatbed" },
  { id: "coil-carrier", label: "Coil Carrier / Coil Well", group: "flatbeds-heavy", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "flatbed" },
  { id: "timber-trailer", label: "Timber / Logging Trailer", group: "flatbeds-heavy", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "flatbed" },
  { id: "glass-inloader", label: "Glass Inloader (Float Glass)", group: "flatbeds-heavy", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "specialist" },
  { id: "precast-inloader", label: "Precast Concrete Inloader", group: "flatbeds-heavy", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "specialist" },

  { id: "walking-floor", label: "Walking Floor (Moving Floor)", group: "bulk-agri-waste", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "walking-floor" },
  { id: "tipper", label: "Tipper / Dump Trailer", group: "bulk-agri-waste", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "steel-tipper", label: "Steel Tipper", group: "bulk-agri-waste", kind: "body", regions: ["uk-eu"] },
  { id: "aluminium-tipper", label: "Aluminium Tipper", group: "bulk-agri-waste", kind: "body", regions: ["uk-eu"] },
  { id: "bulker", label: "Bulker / Silo / Powder Tanker", group: "bulk-agri-waste", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "tanker" },
  { id: "grain-bulker", label: "Grain / Agri Bulker", group: "bulk-agri-waste", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "skip-roro", label: "Skip / Roll-On Roll-Off (RoRo)", group: "bulk-agri-waste", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "hook-lift", label: "Scrap / Hook-Lift", group: "bulk-agri-waste", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },

  { id: "tanker", label: "Tanker", group: "tankers", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "tanker" },
  { id: "fuel-tanker", label: "Fuel / Petroleum Tanker", group: "tankers", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "fuel-tanker" },
  { id: "chemical-tanker", label: "Chemical / ADR Tanker", group: "tankers", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "fuel-tanker" },
  { id: "food-tanker", label: "Food-Grade Liquid Tanker", group: "tankers", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "tanker" },
  { id: "cryogenic-tanker", label: "Cryogenic / Gas Tanker (LPG/LNG/CO₂)", group: "tankers", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "fuel-tanker" },
  { id: "bitumen-tanker", label: "Bitumen / Heated Tanker", group: "tankers", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "tanker" },
  { id: "vacuum-tanker", label: "Vacuum / Waste Tanker", group: "tankers", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "tanker" },

  { id: "container", label: "Container", group: "intermodal", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "skeletal-chassis", label: "Skeletal / Container Chassis (20'/40'/45'/HC)", group: "intermodal", kind: "body", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "side-loader", label: "Side-Loader (Sidelifter)", group: "intermodal", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "specialist" },
  { id: "iso-tank-chassis", label: "ISO Tank Container Chassis", group: "intermodal", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "tanker" },
  { id: "genset-reefer-chassis", label: "Genset Reefer Chassis", group: "intermodal", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "reefer" },

  { id: "car-transporter", label: "Car Transporter (Single / Multi-Deck)", group: "specialist", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "specialist" },
  { id: "car-transporter-enclosed", label: "Enclosed Prestige Car Transporter", group: "specialist", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "specialist" },
  { id: "recovery", label: "Recovery / Tilt-Slide", group: "specialist", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "specialist" },
  { id: "tow-truck", label: "Tow Truck", group: "specialist", kind: "body", regions: ["uk-eu"] },
  { id: "plant-carrier", label: "Plant / Machinery Carrier (Beavertail / Ramps)", group: "specialist", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "low-loader" },
  { id: "livestock", label: "Livestock Carrier", group: "specialist", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "specialist" },
  { id: "boat-transporter", label: "Boat / Yacht Transporter", group: "specialist", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "heavy-haulage" },
  { id: "abnormal-load", label: "Wind-Turbine / Oversize Escort (Abnormal Load)", group: "specialist", kind: "body", regions: ["uk-eu", "us", "asia", "au"], specialist: "heavy-haulage" },

  { id: "crane", label: "Crane / HIAB", group: "specialist", kind: "equipment", regions: ["uk-eu", "us", "asia", "au"], specialist: "crane" },
  { id: "moffett", label: "Moffett (Truck-Mounted Forklift)", group: "specialist", kind: "equipment", regions: ["uk-eu", "us", "asia", "au"], specialist: "crane" },
  { id: "lift", label: "Tail-lift", group: "vans-rigids", kind: "equipment", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "xl", label: "XL certified", group: "standard-trailers", kind: "equipment", regions: ["uk-eu"] },
  { id: "ramp", label: "Ramps", group: "specialist", kind: "equipment", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "reefer-generator", label: "Reefer generator", group: "standard-trailers", kind: "equipment", regions: ["uk-eu", "us", "asia", "au"], specialist: "reefer" },
  { id: "multi-temp", label: "Multi-temp", group: "standard-trailers", kind: "equipment", regions: ["uk-eu", "us", "asia", "au"], specialist: "reefer" },
  { id: "temp-log", label: "Temperature logger", group: "standard-trailers", kind: "equipment", regions: ["uk-eu", "us", "asia", "au"] },
  { id: "poles", label: "Poles", group: "standard-trailers", kind: "equipment", regions: ["uk-eu"] },
  { id: "liftgate", label: "Liftgate", group: "vans-rigids", kind: "equipment", regions: ["us"] },
  { id: "pallet-jack", label: "Pallet jack", group: "vans-rigids", kind: "equipment", regions: ["us"] },
  { id: "straps", label: "Straps", group: "flatbeds-heavy", kind: "equipment", regions: ["us"] },
  { id: "tarps", label: "Tarps", group: "flatbeds-heavy", kind: "equipment", regions: ["us"] },
  { id: "chains", label: "Chains", group: "flatbeds-heavy", kind: "equipment", regions: ["us"] },
  { id: "e-track", label: "E-track", group: "standard-trailers", kind: "equipment", regions: ["us"] },
  { id: "genset", label: "Genset", group: "intermodal", kind: "equipment", regions: ["asia"] },
  { id: "twist-locks", label: "Twist-locks", group: "intermodal", kind: "equipment", regions: ["asia", "au"] },
  { id: "lashing", label: "Lashing", group: "flatbeds-heavy", kind: "equipment", regions: ["asia"] },
  { id: "tail-lift", label: "Tail-lift", group: "vans-rigids", kind: "equipment", regions: ["asia"] },
  { id: "gates", label: "Gates", group: "specialist", kind: "equipment", regions: ["au"] },
  { id: "meathooks", label: "Meat hooks", group: "standard-trailers", kind: "equipment", regions: ["au"] },
  { id: "load-restraint", label: "Load restraint", group: "flatbeds-heavy", kind: "equipment", regions: ["au"] },
];

export const ADR_CLASSES = [
  { id: "1.1", class: "1", division: "1.1", label: "Class 1.1 Mass explosion", league: "high-security", bespoke: true },
  { id: "1.2", class: "1", division: "1.2", label: "Class 1.2 Projection hazard", league: "high-security", bespoke: true },
  { id: "1.3", class: "1", division: "1.3", label: "Class 1.3 Fire / minor blast", league: "high-security", bespoke: true },
  { id: "1.4", class: "1", division: "1.4", label: "Class 1.4 No significant hazard", league: "high-security", bespoke: true },
  { id: "1.5", class: "1", division: "1.5", label: "Class 1.5 Very insensitive explosives", league: "high-security", bespoke: true },
  { id: "1.6", class: "1", division: "1.6", label: "Class 1.6 Extremely insensitive articles", league: "high-security", bespoke: true },
  { id: "2.1", class: "2", division: "2.1", label: "Class 2.1 Flammable gases", league: "standard", bespoke: false },
  { id: "2.2", class: "2", division: "2.2", label: "Class 2.2 Non-flammable, non-toxic gases", league: "standard", bespoke: false },
  { id: "2.3", class: "2", division: "2.3", label: "Class 2.3 Toxic gases", league: "standard", bespoke: false },
  { id: "3", class: "3", division: "3", label: "Class 3 Flammable liquids", league: "standard", bespoke: false },
  { id: "4.1", class: "4", division: "4.1", label: "Class 4.1 Flammable solids", league: "standard", bespoke: false },
  { id: "4.2", class: "4", division: "4.2", label: "Class 4.2 Spontaneously combustible", league: "standard", bespoke: false },
  { id: "4.3", class: "4", division: "4.3", label: "Class 4.3 Dangerous when wet", league: "standard", bespoke: false },
  { id: "5.1", class: "5", division: "5.1", label: "Class 5.1 Oxidising substances", league: "standard", bespoke: false },
  { id: "5.2", class: "5", division: "5.2", label: "Class 5.2 Organic peroxides", league: "standard", bespoke: false },
  { id: "6.1", class: "6", division: "6.1", label: "Class 6.1 Toxic substances", league: "standard", bespoke: false },
  { id: "6.2", class: "6", division: "6.2", label: "Class 6.2 Infectious substances", league: "standard", bespoke: false },
  { id: "7", class: "7", division: "7", label: "Class 7 Radioactive material", league: "high-security", bespoke: true },
  { id: "8", class: "8", division: "8", label: "Class 8 Corrosive substances", league: "standard", bespoke: false },
  { id: "9", class: "9", division: "9", label: "Class 9 Miscellaneous (including lithium batteries)", league: "standard", bespoke: false },
];

const SPECIALIST_RANGES = {
  "uk-eu": {
    reefer: { min: 0.12, max: 0.28, unit: "eurPerKm" },
    flatbed: { min: 0.1, max: 0.24, unit: "eurPerKm" },
    crane: { min: 0.08, max: 0.22, unit: "eurPerKm" },
    "low-loader": { min: 0.35, max: 0.75, unit: "eurPerKm" },
    "walking-floor": { min: 0.12, max: 0.3, unit: "eurPerKm" },
    "fuel-tanker": { min: 0.22, max: 0.48, unit: "eurPerKm" },
    tanker: { min: 0.16, max: 0.36, unit: "eurPerKm" },
    "heavy-haulage": { min: 0.55, max: 1.4, unit: "eurPerKm" },
    specialist: { min: 0.18, max: 0.45, unit: "eurPerKm" },
    adr: { min: 0.15, max: 0.38, unit: "eurPerKm" },
    "adr-high-security": { min: 0.8, max: 2.4, unit: "eurPerKm" },
  },
  us: {
    reefer: { min: 0.22, max: 0.48, unit: "usdPerMile" },
    flatbed: { min: 0.18, max: 0.4, unit: "usdPerMile" },
    crane: { min: 0.12, max: 0.32, unit: "usdPerMile" },
    "low-loader": { min: 0.45, max: 0.95, unit: "usdPerMile" },
    "walking-floor": { min: 0.16, max: 0.38, unit: "usdPerMile" },
    "fuel-tanker": { min: 0.28, max: 0.62, unit: "usdPerMile" },
    tanker: { min: 0.22, max: 0.5, unit: "usdPerMile" },
    "heavy-haulage": { min: 0.7, max: 1.8, unit: "usdPerMile" },
    specialist: { min: 0.24, max: 0.58, unit: "usdPerMile" },
    adr: { min: 0.2, max: 0.5, unit: "usdPerMile" },
    "adr-high-security": { min: 1.1, max: 3.2, unit: "usdPerMile" },
  },
  asia: {
    reefer: { min: 0.12, max: 0.28, unit: "usdPerKm" },
    flatbed: { min: 0.1, max: 0.24, unit: "usdPerKm" },
    crane: { min: 0.08, max: 0.2, unit: "usdPerKm" },
    "low-loader": { min: 0.32, max: 0.7, unit: "usdPerKm" },
    "walking-floor": { min: 0.12, max: 0.28, unit: "usdPerKm" },
    "fuel-tanker": { min: 0.2, max: 0.46, unit: "usdPerKm" },
    tanker: { min: 0.16, max: 0.34, unit: "usdPerKm" },
    "heavy-haulage": { min: 0.5, max: 1.3, unit: "usdPerKm" },
    specialist: { min: 0.16, max: 0.42, unit: "usdPerKm" },
    adr: { min: 0.14, max: 0.36, unit: "usdPerKm" },
    "adr-high-security": { min: 0.75, max: 2.2, unit: "usdPerKm" },
  },
  au: {
    reefer: { min: 0.22, max: 0.48, unit: "audPerKm" },
    flatbed: { min: 0.18, max: 0.4, unit: "audPerKm" },
    crane: { min: 0.14, max: 0.34, unit: "audPerKm" },
    "low-loader": { min: 0.55, max: 1.15, unit: "audPerKm" },
    "walking-floor": { min: 0.2, max: 0.46, unit: "audPerKm" },
    "fuel-tanker": { min: 0.35, max: 0.75, unit: "audPerKm" },
    tanker: { min: 0.26, max: 0.58, unit: "audPerKm" },
    "heavy-haulage": { min: 0.85, max: 2.1, unit: "audPerKm" },
    specialist: { min: 0.28, max: 0.68, unit: "audPerKm" },
    adr: { min: 0.24, max: 0.55, unit: "audPerKm" },
    "adr-high-security": { min: 1.2, max: 3.4, unit: "audPerKm" },
  },
};

const CATALOG_BY_ID = Object.fromEntries(EQUIPMENT_CATALOG.map((item) => [item.id, item]));
const ADR_BY_ID = Object.fromEntries(ADR_CLASSES.map((item) => [item.id, item]));

/** @param {string} [id] */
export function isPropulsionId(id) {
  return PROPULSION_IDS.includes(id);
}

/** @param {string} [id] */
export function getPropulsion(id) {
  return PROPULSION_TYPES.find((item) => item.id === id) || PROPULSION_TYPES[0];
}

/** @param {string} [regionId] */
export function catalogForRegion(regionId = "uk-eu") {
  return EQUIPMENT_CATALOG.filter((item) => item.regions.includes(regionId));
}

/** @param {string} [regionId] */
export function bodyTypesForRegion(regionId = "uk-eu") {
  return catalogForRegion(regionId).filter((item) => item.kind === "body").map((item) => item.id);
}

/** @param {string} [regionId] */
export function equipmentForRegion(regionId = "uk-eu") {
  return catalogForRegion(regionId).filter((item) => item.kind === "equipment").map((item) => item.id);
}

/** @param {string} [id] */
export function getCatalogItem(id) {
  return CATALOG_BY_ID[id] || null;
}

/** @param {string} [id] */
export function catalogLabel(id) {
  return CATALOG_BY_ID[id]?.label || id || "";
}

/**
 * @param {string} [value]
 * @returns {typeof ADR_CLASSES[number] | null}
 */
export function resolveAdrClass(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  if (ADR_BY_ID[raw]) return ADR_BY_ID[raw];
  const compact = raw.replace(/^class\s*/i, "").replace(/\s+/g, "");
  if (ADR_BY_ID[compact]) return ADR_BY_ID[compact];
  const major = compact.match(/^([1-9])/);
  if (!major) return null;
  if (major[1] === "1") return ADR_BY_ID["1.1"];
  if (major[1] === "7") return ADR_BY_ID["7"];
  const fallback = ADR_CLASSES.find((item) => item.class === major[1] && item.league === "standard");
  return fallback || null;
}

/** @param {string} [value] */
export function isHighSecurityAdr(value) {
  return resolveAdrClass(value)?.league === "high-security";
}

/** @param {string} [regionId] */
export function specialistRangesForRegion(regionId = "uk-eu") {
  return SPECIALIST_RANGES[regionId] || SPECIALIST_RANGES["uk-eu"];
}

export const CATALOG_ALIASES = {
  "small van": "small-van",
  "panel van": "panel-van-lwb",
  "swb": "panel-van-swb",
  "mwb": "panel-van-mwb",
  "lwb": "panel-van-lwb",
  luton: "luton-box-van",
  "box van": "luton-box-van",
  "tail lift": "luton-box-van-tail-lift",
  "tail-lift": "luton-box-van-tail-lift",
  "7.5t": "box-7-5t",
  "18t": "rigid-18t",
  "26t": "rigid-26t",
  "refrigerated van": "reefer-van-rigid",
  tautliner: "curtainsider",
  curtainsider: "curtainsider",
  mega: "mega",
  "double deck": "double-deck",
  "double-deck": "double-deck",
  "dry van": "dry-van",
  "box trailer": "box-trailer",
  reefer: "reefer",
  "dual temp": "reefer",
  "multi temp": "reefer",
  "multi-temp": "reefer",
  isotherm: "isotherm",
  "meat hanging": "meat-hanging",
  "swap body": "swap-body",
  bdf: "swap-body",
  "road train": "road-train",
  "b-double": "b-double",
  "wing van": "wing-van",
  flatbed: "flatbed",
  platform: "flatbed",
  "step deck": "step-deck",
  "drop deck": "step-deck",
  "low loader": "low-loader",
  lowboy: "low-loader",
  rgn: "rgn",
  extendable: "extendable",
  trombone: "extendable",
  "heavy haulage": "heavy-haulage",
  stgo: "heavy-haulage",
  conestoga: "conestoga",
  "coil carrier": "coil-carrier",
  "coil well": "coil-carrier",
  timber: "timber-trailer",
  logging: "timber-trailer",
  "glass inloader": "glass-inloader",
  precast: "precast-inloader",
  "walking floor": "walking-floor",
  "moving floor": "walking-floor",
  tipper: "tipper",
  dump: "tipper",
  bulker: "bulker",
  silo: "bulker",
  "powder tanker": "bulker",
  grain: "grain-bulker",
  skip: "skip-roro",
  roro: "skip-roro",
  "hook lift": "hook-lift",
  "hook-lift": "hook-lift",
  "fuel tanker": "fuel-tanker",
  "petroleum tanker": "fuel-tanker",
  "chemical tanker": "chemical-tanker",
  "food tanker": "food-tanker",
  "food-grade": "food-tanker",
  cryogenic: "cryogenic-tanker",
  bitumen: "bitumen-tanker",
  vacuum: "vacuum-tanker",
  tanker: "tanker",
  skeletal: "skeletal-chassis",
  "container chassis": "skeletal-chassis",
  sidelifter: "side-loader",
  "side loader": "side-loader",
  "iso tank": "iso-tank-chassis",
  "genset reefer": "genset-reefer-chassis",
  "car transporter": "car-transporter",
  "tilt slide": "recovery",
  recovery: "recovery",
  beavertail: "plant-carrier",
  hiab: "crane",
  crane: "crane",
  moffett: "moffett",
  livestock: "livestock",
  yacht: "boat-transporter",
  "boat transporter": "boat-transporter",
  "wind turbine": "abnormal-load",
  "abnormal load": "abnormal-load",
  "low-loader": "low-loader",
  "walking-floor": "walking-floor",
  "fuel-tanker": "fuel-tanker",
};
