const SEA_COUNTRIES = new Set(["GB", "IE", "JP", "SG", "AU", "NZ", "PH", "ID", "MT", "CY", "IS"]);
const ISLAND_HINTS = /\b(dublin|belfast|cork|isle of wight|tasmania|hobart|hokkaido|okinawa|singapore|honolulu|maui)\b/i;

export const INCLUSIONS_CODE = "INCLUSIONS_DECLARATION_REQUIRED";

export function emptyRateInclusions() {
  return {
    allInclusive: false,
    tollsIncluded: false,
    ferriesIncluded: false,
    customsPortIncluded: false,
    waitingTimeIncluded: false,
    inclusionsNote: "",
    declared: false,
  };
}

export function allInclusiveDeclaration(note = "") {
  return {
    allInclusive: true,
    tollsIncluded: true,
    ferriesIncluded: true,
    customsPortIncluded: true,
    waitingTimeIncluded: true,
    inclusionsNote: note,
    declared: true,
  };
}

/**
 * @param {Record<string, any>} [load]
 */
export function routeNeedsFerryHighlight(load = {}) {
  const origin = String(load.originCountry || "").toUpperCase();
  const dest = String(load.destCountry || "").toUpperCase();
  if (load.seaCrossing || load.crossSea || load.ferryRequired) return true;
  if (origin && dest && origin !== dest && (SEA_COUNTRIES.has(origin) || SEA_COUNTRIES.has(dest))) return true;
  if (origin === "GB" || dest === "GB" || origin === "IE" || dest === "IE") return true;
  const lane = `${load.originCity || ""} ${load.destCity || ""} ${load.originPostcode || ""} ${load.destPostcode || ""}`;
  return ISLAND_HINTS.test(lane);
}

/**
 * @param {Record<string, any>} [input]
 */
export function normalizeRateInclusions(input) {
  if (!input || typeof input !== "object") return emptyRateInclusions();
  const allInclusive = input.allInclusive === true;
  return {
    allInclusive,
    tollsIncluded: allInclusive ? true : input.tollsIncluded === true,
    ferriesIncluded: allInclusive ? true : input.ferriesIncluded === true,
    customsPortIncluded: allInclusive ? true : input.customsPortIncluded === true,
    waitingTimeIncluded: allInclusive ? true : input.waitingTimeIncluded === true,
    inclusionsNote: String(input.inclusionsNote || "").slice(0, 280),
    declared: input.declared === true || input.allInclusive === true || input.allInclusive === false,
  };
}

/**
 * Explicit declaration required: either allInclusive true, or allInclusive false plus each itemised flag present as boolean.
 * @param {Record<string, any>} [input]
 * @param {Record<string, any>} [load]
 */
export function validateRateInclusions(input, load = {}) {
  if (!input || typeof input !== "object") {
    return {
      ok: false,
      code: INCLUSIONS_CODE,
      error: "Declare whether the rate is all-inclusive or itemise tolls, ferries, customs/port fees and waiting time before submitting.",
      ferryHighlight: routeNeedsFerryHighlight(load),
    };
  }
  if (typeof input.allInclusive !== "boolean") {
    return {
      ok: false,
      code: INCLUSIONS_CODE,
      error: "Set allInclusive to true or false. A missing inclusions declaration cannot be submitted.",
      ferryHighlight: routeNeedsFerryHighlight(load),
    };
  }
  if (input.allInclusive === false) {
    const required = ["tollsIncluded", "ferriesIncluded", "customsPortIncluded", "waitingTimeIncluded"];
    const missing = required.filter((key) => typeof input[key] !== "boolean");
    if (missing.length) {
      return {
        ok: false,
        code: INCLUSIONS_CODE,
        error: `Itemised rates must explicitly declare ${missing.join(", ")}.`,
        ferryHighlight: routeNeedsFerryHighlight(load),
      };
    }
  }
  const inclusions = normalizeRateInclusions({ ...input, declared: true });
  return {
    ok: true,
    code: null,
    inclusions,
    summary: summarizeRateInclusions(inclusions, load),
    ferryHighlight: routeNeedsFerryHighlight(load),
  };
}

/**
 * @param {Record<string, any>} inclusions
 * @param {Record<string, any>} [load]
 */
export function summarizeRateInclusions(inclusions, load = {}) {
  const data = normalizeRateInclusions(inclusions);
  if (!data.declared && data.allInclusive !== true) return "Inclusions not declared";
  if (data.allInclusive) {
    return "All-inclusive — covers all road tolls, bridges/tunnels, congestion/LEZ, and ferries/sea crossings.";
  }
  const parts = [
    data.tollsIncluded ? "tolls/bridges/tunnels/MAUT/LEZ included" : "tolls/bridges/tunnels/MAUT/LEZ excluded",
    data.ferriesIncluded ? "ferries/Channel Tunnel/Ro-Ro included" : "ferries/Channel Tunnel/Ro-Ro excluded",
    data.customsPortIncluded ? "customs/port/terminal fees included" : "customs/port/terminal fees excluded",
    data.waitingTimeIncluded ? "waiting time/demurrage included" : "waiting time/demurrage excluded",
  ];
  const ferry = routeNeedsFerryHighlight(load) && !data.ferriesIncluded
    ? " Ferry / sea crossing is highlighted for this lane and is not included."
    : "";
  const note = data.inclusionsNote ? ` Note: ${data.inclusionsNote}` : "";
  return `Itemised rate: ${parts.join("; ")}.${ferry}${note}`;
}

export function inclusionsResponse(check) {
  return {
    error: check.error,
    code: INCLUSIONS_CODE,
    inclusions_declaration_required: true,
    ferryHighlight: Boolean(check.ferryHighlight),
  };
}
