import { isHighSecurityAdr, resolveAdrClass } from "./catalog.js";

const CLASS_LABELS = {
  1: "Explosives",
  2: "Gases",
  3: "Flammable liquids",
  4: "Flammable solids",
  5: "Oxidising substances",
  6: "Toxic / infectious",
  7: "Radioactive",
  8: "Corrosives",
  9: "Miscellaneous dangerous goods",
};

const UN_CATALOG = {
  UN3480: { class: "9", packingGroup: "II", tunnelCode: "E", name: "Lithium ion batteries" },
  UN3481: { class: "9", packingGroup: "II", tunnelCode: "E", name: "Lithium ion batteries packed with equipment" },
  UN1203: { class: "3", packingGroup: "II", tunnelCode: "D/E", name: "Petrol / gasoline" },
  UN1202: { class: "3", packingGroup: "III", tunnelCode: "D/E", name: "Diesel fuel" },
  UN1993: { class: "3", packingGroup: "III", tunnelCode: "D/E", name: "Flammable liquid, n.o.s." },
  UN1830: { class: "8", packingGroup: "II", tunnelCode: "E", name: "Sulphuric acid" },
  UN1950: { class: "2", packingGroup: "", tunnelCode: "D", name: "Aerosols" },
  UN3077: { class: "9", packingGroup: "III", tunnelCode: "E", name: "Environmentally hazardous substance, solid" },
};

const TUNNEL_CODES = ["B", "B/D", "B/E", "C", "C/D", "C/E", "D", "D/E", "E"];

/**
 * @param {string} text
 */
export function parseAdr(text) {
  const source = String(text || "");
  const unMatch = source.match(/\bUN\s*([0-9]{4})\b/i);
  const unNumber = unMatch ? `UN${unMatch[1]}` : "";
  const catalog = unNumber ? UN_CATALOG[unNumber] : null;
  const classMatch = source.match(/\b(?:ADR\s*)?class(?:e)?\s*([1-9](?:\.[1-6])?)\b/i) || source.match(/\bADR\s*([1-9](?:\.[1-6])?)\b/i);
  const pgMatch = source.match(/\b(?:PG|packing group)\s*(I{1,3}|[123])\b/i);
  const tunnelMatch = source.match(/\btunnel(?:\s*code)?\s*([BCDE](?:\/[DE])?)\b/i);
  const limited = /\b(limited quantit(?:y|ies)|LQ)\b/i.test(source);
  const excepted = /\b(excepted quantit(?:y|ies)|EQ)\b/i.test(source);
  const adrMention = /\bADR\b/i.test(source) || Boolean(unNumber);

  let packingGroup = "";
  if (pgMatch) {
    const raw = pgMatch[1].toUpperCase();
    packingGroup = raw === "1" || raw === "I" ? "I" : raw === "2" || raw === "II" ? "II" : "III";
  } else if (catalog?.packingGroup) {
    packingGroup = catalog.packingGroup;
  }

  const rawClass = classMatch ? classMatch[1] : catalog?.class || "";
  const resolved = resolveAdrClass(rawClass);
  const adrClass = resolved?.class || (rawClass ? String(rawClass).split(".")[0] : "");
  const tunnelCode = tunnelMatch ? tunnelMatch[1].toUpperCase() : catalog?.tunnelCode || "";
  const highSecurity = Boolean(resolved && isHighSecurityAdr(resolved.id));

  return {
    isAdr: adrMention || Boolean(resolved),
    unNumber,
    properShippingName: catalog?.name || "",
    class: adrClass,
    division: resolved?.division || rawClass || "",
    classId: resolved?.id || adrClass,
    classLabel: resolved?.label || (adrClass ? CLASS_LABELS[Number(adrClass)] : ""),
    league: resolved?.league || (adrClass ? "standard" : ""),
    highSecurity,
    bespokeQuote: highSecurity,
    packingGroup,
    tunnelCode: TUNNEL_CODES.includes(tunnelCode) ? tunnelCode : tunnelCode,
    limitedQuantities: limited,
    exceptedQuantities: excepted,
  };
}

/**
 * @param {ReturnType<typeof parseAdr>} adr
 * @param {{ driverAdr?: boolean, vehicleAdrKit?: boolean, insuranceAdr?: boolean, adrClass1?: boolean, adrClass7?: boolean }} [credentials]
 */
export function verifyAdrCompliance(adr, credentials = {}) {
  if (!adr?.isAdr) {
    return { required: false, ok: true, prompts: [], blockers: [] };
  }
  const prompts = [];
  const blockers = [];
  if (!adr.unNumber) prompts.push("Add the UN number (for example UN3480) before publishing this dangerous-goods load.");
  if (!adr.class) prompts.push("Confirm the ADR class 1–9.");
  if (!adr.packingGroup && adr.class !== "2" && adr.class !== "7") {
    prompts.push("Confirm packing group I, II or III.");
  }
  if (!adr.tunnelCode) prompts.push("Add the ADR tunnel restriction code.");
  if (!credentials.driverAdr) {
    prompts.push("Assign a driver holding a valid ADR training certificate.");
    blockers.push("driver-adr");
  }
  if (!credentials.vehicleAdrKit) {
    prompts.push("Confirm the vehicle carries the ADR equipment kit, orange plates and instructions in writing.");
    blockers.push("vehicle-adr");
  }
  if (!credentials.insuranceAdr) {
    prompts.push("Confirm carrier liability insurance covers the declared ADR class.");
    blockers.push("insurance-adr");
  }
  if (adr.class === "1" || adr.highSecurity && adr.class === "1") {
    prompts.push("Class 1 Explosives requires EX/II or EX/III vehicles, a specialist security plan and escort. This is a bespoke high-security quote, not a standard ADR uplift.");
    if (!credentials.adrClass1) blockers.push("adr-class-1");
  }
  if (adr.class === "7") {
    prompts.push("Class 7 Radioactive material requires specialist Class 7 clearance, radiation protection and escort. This is a bespoke high-security quote, not a standard ADR uplift.");
    if (!credentials.adrClass7) blockers.push("adr-class-7");
  }
  return {
    required: true,
    ok: blockers.length === 0 && Boolean(adr.unNumber && adr.class),
    prompts,
    blockers,
    league: adr.league || (adr.class === "1" || adr.class === "7" ? "high-security" : "standard"),
    highSecurity: adr.class === "1" || adr.class === "7" || Boolean(adr.highSecurity),
  };
}

export { UN_CATALOG, CLASS_LABELS, TUNNEL_CODES };
