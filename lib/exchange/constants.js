/** @typedef {'van'|'solo'|'semi-trailer'|'double-trailer'} VehicleSize */

export const KM_PER_MILE = 1.609344;
export const MILE_PER_KM = 1 / KM_PER_MILE;
export const SDR_PER_KG = 8.33;

export const FX = {
  EURGBP: 0.862,
  EURPLN: 4.28,
  GBPPLN: 4.965,
  SDREUR: 1.174,
  SDRGBP: 1.012,
  asOf: "2026-12-26",
};

export const VEHICLE_SIZES = [
  { id: "semi-trailer", label: "Semi-trailer / artic" },
  { id: "solo", label: "Solo / rigid" },
  { id: "van", label: "Van" },
  { id: "double-trailer", label: "Double trailer" },
];

export const BODY_TYPES = [
  "curtainsider",
  "box",
  "rigid",
  "reefer",
  "isotherm",
  "meat-hanging",
  "tanker",
  "steel-tipper",
  "aluminium-tipper",
  "tow-truck",
  "flatbed",
  "mega",
];

export const EQUIPMENT = [
  "crane",
  "lift",
  "xl",
  "double-deck",
  "ramp",
  "reefer-generator",
  "multi-temp",
  "temp-log",
  "poles",
];

export const CUSTOMS = ["TIR", "ATA", "ECMT"];
export const SECURING = ["mats", "straps", "bar", "corners"];
export const CERTIFICATES = [
  "ADR",
  "waste-permits",
  "GMP+",
  "OQUALIM",
  "TASCC",
  "TAPA-TSR-1",
  "TAPA-TSR-2",
  "TAPA-TSR-3",
  "high-value",
];

export const LOADING_WAYS = ["top", "side", "back"];
export const FREIGHT_TYPES = ["FTL", "LTL", "Multifreight"];
export const LANGUAGES = [
  { id: "en", label: "English" },
  { id: "pl", label: "Polski" },
  { id: "de", label: "Deutsch" },
  { id: "fr", label: "Français" },
  { id: "it", label: "Italiano" },
  { id: "es", label: "Español" },
  { id: "nl", label: "Nederlands" },
  { id: "ro", label: "Română" },
  { id: "lt", label: "Lietuvių" },
  { id: "cz", label: "Čeština" },
];

export const DEFAULT_SETTINGS = {
  distanceUnit: "km",
  minDistanceMiles: 25,
  minDistanceKm: 41,
  enforceMode: "block",
  rateFloors: {
    van: { gbpPerMile: 1.2, eurPerKm: 0.85 },
    solo: { gbpPerMile: 1.6, eurPerKm: 1.15 },
    "semi-trailer": { gbpPerMile: 1.85, eurPerKm: 1.3 },
    "double-trailer": { gbpPerMile: 2.1, eurPerKm: 1.5 },
  },
};

export const IDTF_CODES = {
  "10001": "Wheat",
  "10042": "Barley",
  "20011": "Sugar",
  "30021": "Animal feed compound",
  "40110": "Food-grade starch",
};

export const SUPPORT_EMAIL = "accounts@silverlady.group";
export const COMPANY_LEGAL = "Silver Lady Holdings Limited";
