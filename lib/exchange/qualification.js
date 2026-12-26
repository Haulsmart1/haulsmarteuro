import { getCatalogItem, isHighSecurityAdr, resolveAdrClass } from "./catalog.js";
import { getRegion } from "./regions.js";

export const QUALIFICATION_CODE = "QUALIFICATION_REQUIRED";

const LIGHT_VEHICLE_SIZES = new Set(["van", "sprinter"]);
const LIGHT_BODY_TYPES = new Set([
  "van", "small-van", "panel-van-swb", "panel-van-mwb", "panel-van-lwb",
  "luton-box-van", "luton-box-van-tail-lift", "sprinter", "box",
]);
const HGV_BODY_TYPES = new Set([
  "box-7-5t", "rigid-18t", "rigid-26t", "rigid", "curtainsider", "mega", "double-deck",
  "box-trailer", "dry-van", "reefer", "walking-floor", "low-loader", "rgn", "fuel-tanker",
  "chemical-tanker", "heavy-haulage", "b-double", "road-train", "abnormal-load", "tanker",
]);

export const REGIONAL_COMPLIANCE = {
  "uk-eu": {
    hgv: {
      field: "operator_licence",
      label: "UK Standard National / International Operator's Licence or EU Community Licence",
      documents: ["UK Standard National O-Licence", "UK Standard International O-Licence", "EU Community Licence"],
    },
    international: {
      field: "international_operator_licence",
      label: "UK Standard International O-Licence / EU Community Licence (plus TIR/ECMT where applicable)",
      documents: ["UK Standard International O-Licence", "EU Community Licence", "TIR", "ECMT"],
    },
    adr: {
      field: "adr_classes",
      label: "ADR dangerous goods certification for Classes 2–6, 8 and 9",
      documents: ["ADR driver certificate", "ADR vehicle kit"],
    },
    adrClass1: {
      field: "adr_class_1",
      label: "ADR Class 1 Explosives specialist clearance (EX/II & EX/III)",
      documents: ["ADR Class 1 certificate", "EX/II or EX/III vehicle approval"],
    },
    adrClass7: {
      field: "adr_class_7",
      label: "ADR Class 7 Radioactive specialist clearance",
      documents: ["ADR Class 7 certificate", "radiation protection arrangements"],
    },
    vanOnlyHint: "Van-only accounts without an Operator's Licence can only quote on van / light-commercial loads.",
  },
  us: {
    hgv: {
      field: "operator_licence",
      label: "Active FMCSA USDOT + MC Operating Authority + CDL + Cargo Insurance COI",
      documents: ["USDOT", "MC Operating Authority", "CDL", "Cargo Insurance COI"],
    },
    international: {
      field: "international_operator_licence",
      label: "US–Canada / US–Mexico Bonded Carrier / C-TPAT / FAST Authority",
      documents: ["Bonded Carrier authority", "C-TPAT", "FAST"],
    },
    adr: {
      field: "adr_classes",
      label: "PHMSA / FMCSA HAZMAT Safety Permit (HMSP) + CDL H-Endorsement",
      documents: ["HAZMAT Safety Permit (HMSP)", "CDL H-Endorsement"],
    },
    adrClass1: {
      field: "adr_class_1",
      label: "Class 1 Explosives specialist clearance (HMSP + CDL H-Endorsement)",
      documents: ["Class 1 HMSP", "CDL H-Endorsement", "explosives security plan"],
    },
    adrClass7: {
      field: "adr_class_7",
      label: "Class 7 HRCQ Radioactive specialist clearance",
      documents: ["HRCQ radioactive clearance", "CDL H-Endorsement"],
    },
    vanOnlyHint: "Van-only accounts without FMCSA USDOT/MC authority can only quote on van / light-commercial loads.",
  },
  asia: {
    hgv: {
      field: "operator_licence",
      label: "National Heavy Commercial Operator Permit",
      documents: ["National Heavy Commercial Operator Permit"],
    },
    international: {
      field: "international_operator_licence",
      label: "ASEAN CBTA / GCC Customs Transit / Cross-Border Bonded Carrier Permit",
      documents: ["ASEAN CBTA", "GCC Customs Transit", "Cross-Border Bonded Carrier Permit"],
    },
    adr: {
      field: "adr_classes",
      label: "IMDG / National Dangerous Goods Transport Permit",
      documents: ["IMDG / National Dangerous Goods Transport Permit"],
    },
    adrClass1: {
      field: "adr_class_1",
      label: "Class 1 Explosives specialist clearance",
      documents: ["Class 1 Explosives transport permit"],
    },
    adrClass7: {
      field: "adr_class_7",
      label: "Class 7 Atomic/Radiation Authority specialist clearance",
      documents: ["Atomic/Radiation Authority permit"],
    },
    vanOnlyHint: "Van-only accounts without a National Heavy Commercial Operator Permit can only quote on van / light-commercial loads.",
  },
  au: {
    hgv: {
      field: "operator_licence",
      label: "NHVR Heavy Vehicle Accreditation (NHVAS) + Chain of Responsibility (CoR) + HC/MC Licence",
      documents: ["NHVAS", "Chain of Responsibility (CoR)", "HC/MC Licence"],
    },
    international: {
      field: "international_operator_licence",
      label: "NHVR Interstate / PBS / OSOM Permit + State Biosecurity Clearance",
      documents: ["NHVR Interstate permit", "PBS / OSOM Permit", "State Biosecurity Clearance"],
    },
    adr: {
      field: "adr_classes",
      label: "ADG Code Dangerous Goods Driver & Vehicle Licence",
      documents: ["ADG Driver Licence", "ADG Vehicle Licence"],
    },
    adrClass1: {
      field: "adr_class_1",
      label: "Class 1 State Explosives Licence",
      documents: ["State Explosives Licence"],
    },
    adrClass7: {
      field: "adr_class_7",
      label: "Class 7 ARPANSA/State Radiation Permit",
      documents: ["ARPANSA / State Radiation Permit"],
    },
    vanOnlyHint: "Van-only accounts without NHVAS / CoR / HC-MC accreditation can only quote on van / light-commercial loads.",
  },
};

export function emptyQualifications() {
  return {
    operator_licence: false,
    international_operator_licence: false,
    adr_classes: [],
    adr_class_1: false,
    adr_class_7: false,
    van_only: true,
  };
}

export function demoQualifiedProfile() {
  return {
    operator_licence: true,
    international_operator_licence: true,
    adr_classes: ["2", "3", "4", "5", "6", "8", "9"],
    adr_class_1: false,
    adr_class_7: false,
    van_only: false,
  };
}

/** @param {Record<string, any>} [input] */
export function normalizeQualifications(input = {}) {
  const classes = Array.isArray(input.adr_classes)
    ? input.adr_classes.map((item) => String(item).replace(/^class\s*/i, "").trim()).filter(Boolean)
    : String(input.adr_classes || "")
      .split(/[,\s]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  const operator = Boolean(input.operator_licence);
  return {
    operator_licence: operator,
    international_operator_licence: Boolean(input.international_operator_licence),
    adr_classes: [...new Set(classes)],
    adr_class_1: Boolean(input.adr_class_1),
    adr_class_7: Boolean(input.adr_class_7),
    van_only: input.van_only == null ? !operator : Boolean(input.van_only),
  };
}

/** @param {string} [regionId] */
export function complianceForRegion(regionId) {
  const region = getRegion(regionId);
  return REGIONAL_COMPLIANCE[region.id] || REGIONAL_COMPLIANCE["uk-eu"];
}

export function isHgvLoad(load = {}) {
  const size = String(load.vehicleSize || "");
  const body = String(load.bodyType || "");
  if (HGV_BODY_TYPES.has(body)) return true;
  if (LIGHT_VEHICLE_SIZES.has(size) && (!body || LIGHT_BODY_TYPES.has(body))) return false;
  if (LIGHT_VEHICLE_SIZES.has(size) && getCatalogItem(body)?.group === "vans-rigids" && !HGV_BODY_TYPES.has(body)) {
    return body.startsWith("box-7-5t") || body.startsWith("rigid");
  }
  if (!size) return true;
  return !LIGHT_VEHICLE_SIZES.has(size);
}

export function isInternationalLoad(load = {}) {
  if (load.crossBorder || load.international) return true;
  const origin = String(load.originCountry || "").toUpperCase();
  const dest = String(load.destCountry || "").toUpperCase();
  if (origin && dest && origin !== dest) return true;
  if (load.interstate) return true;
  if ((load.region || "") === "au" && load.originCity && load.destCity && load.originCity !== load.destCity) {
    return true;
  }
  return false;
}

function adrRequirement(load = {}) {
  const resolved = resolveAdrClass(load.adrClass || load.adrDivision || load.dgClass || load.unClass);
  if (resolved) return resolved;
  if (load.adr) return resolveAdrClass("9") || { class: "9", league: "standard", id: "9", label: "Class 9" };
  return null;
}

function coversAdrClass(qualifications, adr) {
  if (!adr) return true;
  if (adr.class === "1") return Boolean(qualifications.adr_class_1);
  if (adr.class === "7") return Boolean(qualifications.adr_class_7);
  const held = qualifications.adr_classes || [];
  return held.includes(adr.class) || held.includes(adr.id) || held.includes("ADR") || held.includes("HAZMAT") || held.includes("ADG") || held.includes("IMDG");
}

/**
 * @param {Record<string, any>} load
 * @param {Record<string, any>} [qualifications]
 */
export function evaluateCarrierQualification(load = {}, qualifications = {}) {
  const region = getRegion(load.region);
  const labels = complianceForRegion(region.id);
  const profile = normalizeQualifications(qualifications);
  const reasons = [];

  if (isHgvLoad(load) && !profile.operator_licence) {
    reasons.push({
      code: "HGV_OPERATOR_LICENCE",
      field: labels.hgv.field,
      requirement: labels.hgv.label,
      documents: labels.hgv.documents,
      message: `This ${region.label} HGV / heavy commercial job requires ${labels.hgv.label}. ${labels.vanOnlyHint}`,
    });
  }

  if (isInternationalLoad(load) && !profile.international_operator_licence) {
    reasons.push({
      code: "INTERNATIONAL_OPERATOR_LICENCE",
      field: labels.international.field,
      requirement: labels.international.label,
      documents: labels.international.documents,
      message: `This ${region.label} international / cross-border job requires ${labels.international.label}. A domestic-only authority cannot quote this load.`,
    });
  }

  const adr = adrRequirement(load);
  if (adr) {
    if (adr.class === "1" && !profile.adr_class_1) {
      reasons.push({
        code: "ADR_CLASS_1",
        field: labels.adrClass1.field,
        requirement: labels.adrClass1.label,
        documents: labels.adrClass1.documents,
        league: "high-security",
        message: `Class 1 Explosives is a Specialist High-Security / Bespoke Quote league. ${labels.adrClass1.label} is required. Standard dangerous-goods certification cannot unlock Class 1.`,
      });
    } else if (adr.class === "7" && !profile.adr_class_7) {
      reasons.push({
        code: "ADR_CLASS_7",
        field: labels.adrClass7.field,
        requirement: labels.adrClass7.label,
        documents: labels.adrClass7.documents,
        league: "high-security",
        message: `Class 7 Radioactive material is a Specialist High-Security / Bespoke Quote league. ${labels.adrClass7.label} is required. Standard dangerous-goods certification cannot unlock Class 7.`,
      });
    } else if (adr.league !== "high-security" && !coversAdrClass(profile, adr)) {
      reasons.push({
        code: "ADR_CLASS",
        field: labels.adr.field,
        requirement: labels.adr.label,
        documents: labels.adr.documents,
        adrClass: adr.id,
        message: `This ${region.label} dangerous-goods load (${adr.label}) requires ${labels.adr.label}.`,
      });
    }
  }

  return {
    ok: reasons.length === 0,
    code: reasons.length ? QUALIFICATION_CODE : null,
    status: reasons.length ? 403 : 200,
    region: region.id,
    qualifications: profile,
    reasons,
    missing: reasons.map((reason) => reason.requirement),
    lockLabel: reasons.length ? `Locked · ${reasons[0].requirement}` : "",
    highSecurity: Boolean(adr && isHighSecurityAdr(adr.id)),
  };
}

export function qualificationResponse(result) {
  return {
    error: result.reasons[0]?.message || "Carrier is not qualified for this load.",
    code: QUALIFICATION_CODE,
    qualification_required: true,
    reasons: result.reasons,
    missing: result.missing,
    region: result.region,
  };
}
