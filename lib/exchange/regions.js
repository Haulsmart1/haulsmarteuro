/** @typedef {'uk-eu'|'us'|'asia'|'au'} RegionId */

export const REGION_IDS = ["uk-eu", "us", "asia", "au"];
export const DEFAULT_REGION = "uk-eu";
export const REGION_STORAGE_KEY = "haulsmart.region";

export const REGIONS = {
  "uk-eu": {
    id: "uk-eu",
    label: "UK & Europe",
    shortLabel: "UK & EU",
    locale: "en-GB",
    currencies: ["GBP", "EUR", "PLN"],
    defaultCurrency: "EUR",
    distanceUnits: ["mi", "km"],
    defaultDistanceUnit: "km",
    weightUnit: "t",
    spaceUnit: "LDM",
    pallet: { name: "Euro pallet", size: "1200×800 mm" },
    taxLabel: "UK/EU VAT",
    taxRate: 0.2,
    liabilityScheme: "cmr-sdr",
    dgScheme: "ADR",
    languages: ["en", "pl", "de", "fr", "it", "es", "nl", "ro", "lt", "cz"],
    vehicleSizes: [
      { id: "van", label: "Van" },
      { id: "solo", label: "Rigid / solo" },
      { id: "semi-trailer", label: "13.6m curtainsider / artic" },
      { id: "double-trailer", label: "Double trailer" },
    ],
    bodyTypes: [
      "curtainsider", "mega", "box", "rigid", "reefer", "flatbed", "tanker", "van", "isotherm", "meat-hanging",
    ],
    equipment: ["crane", "lift", "xl", "double-deck", "ramp", "reefer-generator", "multi-temp", "temp-log", "poles"],
    customs: ["TIR", "ATA", "ECMT"],
    certificates: ["ADR", "EU Community Licence", "UK Operator Licence", "OCP/CMR", "GMP+", "TAPA"],
    docs: ["CMR", "POD", "OCP policy", "Community licence", "ADR certificate"],
    laneHint: "Country + postcode, e.g. IT 36061 → PL 03-044",
    minDistanceMiles: 25,
    minDistanceKm: 41,
    rateFloors: {
      van: { amountPerDistance: 0.85, unit: "eurPerKm", gbpPerMile: 1.2, eurPerKm: 0.85 },
      solo: { amountPerDistance: 1.15, unit: "eurPerKm", gbpPerMile: 1.6, eurPerKm: 1.15 },
      "semi-trailer": { amountPerDistance: 1.3, unit: "eurPerKm", gbpPerMile: 1.85, eurPerKm: 1.3 },
      "double-trailer": { amountPerDistance: 1.5, unit: "eurPerKm", gbpPerMile: 2.1, eurPerKm: 1.5 },
    },
  },
  us: {
    id: "us",
    label: "United States",
    shortLabel: "US",
    locale: "en-US",
    currencies: ["USD"],
    defaultCurrency: "USD",
    distanceUnits: ["mi"],
    defaultDistanceUnit: "mi",
    weightUnit: "lb",
    spaceUnit: "GMA pallet",
    pallet: { name: "GMA pallet", size: '48×40"' },
    taxLabel: "US freight (no VAT)",
    taxRate: 0,
    liabilityScheme: "carmack",
    dgScheme: "HAZMAT",
    languages: ["en", "es"],
    vehicleSizes: [
      { id: "sprinter", label: "Sprinter Van" },
      { id: "hotshot", label: "Hotshot" },
      { id: "box-truck", label: "Box Truck" },
      { id: "dry-van-53", label: "53' Dry Van" },
      { id: "reefer-53", label: "53' Reefer" },
      { id: "flatbed", label: "48'/53' Flatbed" },
      { id: "step-deck", label: "Step-Deck / RGN" },
    ],
    bodyTypes: ["dry-van", "reefer", "flatbed", "step-deck", "rgn", "box", "hotshot", "sprinter"],
    equipment: ["liftgate", "pallet-jack", "straps", "tarps", "chains", "e-track", "temp-log"],
    customs: [" bonded", "in-bond", "FTZ"].map((s) => s.trim()),
    certificates: ["DOT", "MC", "FMCSA", "HAZMAT", "TWIC", "SmartWay"],
    docs: ["BOL", "POD", "Rate confirmation", "COI", "W-9"],
    laneHint: "US ZIP / state, e.g. TX 75201 → IL 60601",
    minDistanceMiles: 50,
    minDistanceKm: 80,
    rateFloors: {
      sprinter: { amountPerDistance: 1.35, unit: "usdPerMile", usdPerMile: 1.35 },
      hotshot: { amountPerDistance: 1.7, unit: "usdPerMile", usdPerMile: 1.7 },
      "box-truck": { amountPerDistance: 1.9, unit: "usdPerMile", usdPerMile: 1.9 },
      "dry-van-53": { amountPerDistance: 2.15, unit: "usdPerMile", usdPerMile: 2.15 },
      "reefer-53": { amountPerDistance: 2.45, unit: "usdPerMile", usdPerMile: 2.45 },
      flatbed: { amountPerDistance: 2.55, unit: "usdPerMile", usdPerMile: 2.55 },
      "step-deck": { amountPerDistance: 2.75, unit: "usdPerMile", usdPerMile: 2.75 },
    },
  },
  asia: {
    id: "asia",
    label: "Asia",
    shortLabel: "Asia",
    locale: "en-SG",
    currencies: ["USD", "SGD", "JPY", "CNY", "INR", "MYR", "AED"],
    defaultCurrency: "USD",
    distanceUnits: ["km"],
    defaultDistanceUnit: "km",
    weightUnit: "t",
    spaceUnit: "CBM",
    pallet: { name: "Asia pallet / CBM", size: "CBM" },
    taxLabel: "Local GST/VAT",
    taxRate: 0.09,
    liabilityScheme: "waybill",
    dgScheme: "IMDG",
    languages: ["en", "zh", "ja", "ko", "ms", "th", "vi", "hi", "ar"],
    vehicleSizes: [
      { id: "container-20", label: "20' Container Drayage" },
      { id: "container-40hc", label: "40' HC Container Drayage" },
      { id: "wing-van", label: "Wing Van" },
      { id: "box-truck", label: "Box Truck" },
      { id: "flatbed", label: "Flatbed" },
      { id: "reefer", label: "Reefer" },
      { id: "cross-border", label: "ASEAN/GCC/East Asia tractor-trailer" },
    ],
    bodyTypes: ["container", "wing-van", "box", "flatbed", "reefer", "curtainsider"],
    equipment: ["genset", "twist-locks", "lashing", "temp-log", "tail-lift"],
    customs: ["ASEAN", "GCC", "China-HK", "India-Nepal"],
    certificates: ["IMDG", "customs-permit", "forwarder-licence"],
    docs: ["Waybill", "Bill of Lading", "IMDG declaration", "customs permit"],
    laneHint: "City / port, e.g. Singapore → Kuala Lumpur",
    minDistanceMiles: 19,
    minDistanceKm: 30,
    rateFloors: {
      "container-20": { amountPerDistance: 1.1, unit: "usdPerKm", usdPerKm: 1.1 },
      "container-40hc": { amountPerDistance: 1.35, unit: "usdPerKm", usdPerKm: 1.35 },
      "wing-van": { amountPerDistance: 0.95, unit: "usdPerKm", usdPerKm: 0.95 },
      "box-truck": { amountPerDistance: 0.8, unit: "usdPerKm", usdPerKm: 0.8 },
      flatbed: { amountPerDistance: 1.05, unit: "usdPerKm", usdPerKm: 1.05 },
      reefer: { amountPerDistance: 1.25, unit: "usdPerKm", usdPerKm: 1.25 },
      "cross-border": { amountPerDistance: 1.45, unit: "usdPerKm", usdPerKm: 1.45 },
    },
  },
  au: {
    id: "au",
    label: "Australia",
    shortLabel: "AU",
    locale: "en-AU",
    currencies: ["AUD"],
    defaultCurrency: "AUD",
    distanceUnits: ["km"],
    defaultDistanceUnit: "km",
    weightUnit: "t",
    spaceUnit: "AU pallet",
    pallet: { name: "AU Standard pallet", size: "1165×1165 mm CHEP/LOSCAM" },
    taxLabel: "ABN / 10% GST",
    taxRate: 0.1,
    liabilityScheme: "cor",
    dgScheme: "ADG",
    languages: ["en"],
    vehicleSizes: [
      { id: "rigid", label: "Rigid" },
      { id: "semi-trailer", label: "Semi-Trailer" },
      { id: "b-double", label: "B-Double" },
      { id: "road-train-double", label: "Road Train (Double)" },
      { id: "road-train-triple", label: "Road Train (Triple)" },
      { id: "mezzanine", label: "Mezzanine" },
    ],
    bodyTypes: ["semi", "b-double", "road-train", "rigid", "mezzanine", "reefer", "flat-top"],
    equipment: ["gates", "meathooks", "twist-locks", "load-restraint", "temp-log"],
    customs: ["biosecurity", "interstate"],
    certificates: ["NHVR", "CoR", "ADG", "ABN", "fatigue"],
    docs: ["Consignment note", "POD", "NHVR permit", "CoR pack", "tax invoice"],
    laneHint: "State + postcode, e.g. NSW 2000 → VIC 3000",
    minDistanceMiles: 25,
    minDistanceKm: 40,
    rateFloors: {
      rigid: { amountPerDistance: 2.4, unit: "audPerKm", audPerKm: 2.4 },
      "semi-trailer": { amountPerDistance: 3.1, unit: "audPerKm", audPerKm: 3.1 },
      "b-double": { amountPerDistance: 3.8, unit: "audPerKm", audPerKm: 3.8 },
      "road-train-double": { amountPerDistance: 4.4, unit: "audPerKm", audPerKm: 4.4 },
      "road-train-triple": { amountPerDistance: 5.1, unit: "audPerKm", audPerKm: 5.1 },
      mezzanine: { amountPerDistance: 3.3, unit: "audPerKm", audPerKm: 3.3 },
    },
  },
};

/** @param {string} [id] */
export function getRegion(id) {
  return REGIONS[id] || REGIONS[DEFAULT_REGION];
}

/** @param {string} [id] */
export function isRegionId(id) {
  return REGION_IDS.includes(id);
}

/**
 * Resolve region from URL, stored preference, then default.
 * @param {{ queryRegion?: string, storedRegion?: string }} [input]
 */
export function resolveRegion(input = {}) {
  if (isRegionId(input.queryRegion)) return input.queryRegion;
  if (isRegionId(input.storedRegion)) return input.storedRegion;
  return DEFAULT_REGION;
}

/** @param {RegionId} regionId */
export function defaultSettingsForRegion(regionId) {
  const region = getRegion(regionId);
  return {
    region: region.id,
    distanceUnit: region.defaultDistanceUnit,
    minDistanceMiles: region.minDistanceMiles,
    minDistanceKm: region.minDistanceKm,
    enforceMode: "block",
    currency: region.defaultCurrency,
    rateFloors: region.rateFloors,
  };
}
