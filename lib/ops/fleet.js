import { catalogLabel, getCatalogItem, getPropulsion, isPropulsionId } from "../exchange/catalog.js";
import { evaluateCarrierQualification, normalizeQualifications } from "../exchange/qualification.js";
import { isRegionId } from "../exchange/regions.js";

export const FLEET_ASSIGNMENT_CODE = "FLEET_ASSIGNMENT_INVALID";

function text(value, max = 120) {
  return String(value || "").trim().slice(0, max);
}

function id(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** @param {Record<string, any>} [input] */
export function normalizeVehicle(input = {}) {
  const region = isRegionId(input.region) ? input.region : "uk-eu";
  const propulsion = isPropulsionId(input.propulsion) ? input.propulsion : "diesel";
  const bodyType = text(input.bodyType || input.equipmentType || input.type, 80);
  return {
    id: text(input.id, 80) || id("veh"),
    registration: text(input.registration || input.plate, 24).toUpperCase(),
    bodyType,
    vehicleSize: text(input.vehicleSize, 40),
    equipmentType: bodyType,
    propulsion,
    greenFleet: Boolean(getPropulsion(propulsion).green),
    region,
    active: input.active !== false,
    telematics: Boolean(input.telematics),
    createdAt: input.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/** @param {Record<string, any>} [input] */
export function validateVehicle(input = {}) {
  const vehicle = normalizeVehicle(input);
  const errors = [];
  if (!vehicle.registration) errors.push("Vehicle registration / plate is required.");
  if (!vehicle.bodyType) errors.push("Equipment / trailer type is required.");
  if (vehicle.bodyType && !getCatalogItem(vehicle.bodyType) && !["semi-trailer", "van", "solo"].includes(vehicle.bodyType)) {
    // Allow catalog ids and a few legacy seed labels.
    if (!catalogLabel(vehicle.bodyType)) errors.push("Choose an equipment type from the global catalog.");
  }
  return { ok: errors.length === 0, errors, vehicle };
}

/** @param {Record<string, any>} [input] */
export function normalizeDriver(input = {}) {
  const region = isRegionId(input.region) ? input.region : "uk-eu";
  const adrClasses = Array.isArray(input.adrClasses || input.adr_classes)
    ? (input.adrClasses || input.adr_classes)
    : String(input.adrClasses || input.adr_classes || "")
      .split(/[,\s]+/)
      .filter(Boolean);
  const licenceHeld = Boolean(input.licenceNumber || input.hgvLicence || input.cdl || input.commercialLicence || input.operator_licence);
  return {
    id: text(input.id, 80) || id("drv"),
    fullName: text(input.fullName || input.name, 120),
    phone: text(input.phone, 40),
    email: text(input.email, 120).toLowerCase(),
    licenceType: text(input.licenceType || input.licence || "HGV", 40),
    licenceNumber: text(input.licenceNumber || input.hgvLicence || input.cdl || input.commercialLicence, 60),
    adrClasses: [...new Set(adrClasses.map((item) => String(item).replace(/^class\s*/i, "").trim()).filter(Boolean))],
    adrClass1: Boolean(input.adrClass1 || input.adr_class_1),
    adrClass7: Boolean(input.adrClass7 || input.adr_class_7),
    operatorLicence: input.operatorLicence == null ? licenceHeld : Boolean(input.operatorLicence || input.operator_licence),
    internationalLicence: Boolean(input.internationalLicence || input.international_operator_licence),
    region,
    active: input.active !== false,
    createdAt: input.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/** @param {Record<string, any>} [input] */
export function validateDriver(input = {}) {
  const driver = normalizeDriver(input);
  const errors = [];
  if (!driver.fullName) errors.push("Driver full name is required.");
  if (!driver.phone) errors.push("Driver phone is required.");
  if (!driver.licenceNumber) errors.push("HGV / CDL / commercial licence number is required.");
  return { ok: errors.length === 0, errors, driver };
}

export function driverQualifications(driver = {}) {
  const normalized = normalizeDriver(driver);
  return normalizeQualifications({
    operator_licence: normalized.operatorLicence,
    international_operator_licence: normalized.internationalLicence,
    adr_classes: normalized.adrClasses,
    adr_class_1: normalized.adrClass1,
    adr_class_7: normalized.adrClass7,
    van_only: !normalized.operatorLicence,
  });
}

/**
 * Assign one or more drivers to a vehicle. Exactly one primary is kept.
 * @param {any[]} links
 * @param {{ vehicleId?: string, driverIds?: string[], primaryDriverId?: string }} [input]
 */
export function assignDriversToVehicle(links = [], input = {}) {
  const vehicleId = text(input.vehicleId, 80);
  const driverIds = [...new Set((input.driverIds || []).map((item) => text(item, 80)).filter(Boolean))];
  if (!vehicleId) return { ok: false, errors: ["vehicleId is required."], links };
  if (!driverIds.length) return { ok: false, errors: ["Select at least one driver."], links };
  const primaryDriverId = driverIds.includes(input.primaryDriverId) ? input.primaryDriverId : driverIds[0];
  const remaining = (links || []).filter((row) => row.vehicleId !== vehicleId);
  const next = [
    ...remaining,
    ...driverIds.map((driverId) => ({
      vehicleId,
      driverId,
      primary: driverId === primaryDriverId,
      assignedAt: new Date().toISOString(),
    })),
  ];
  return { ok: true, errors: [], links: next, primaryDriverId };
}

export function driversForVehicle(links = [], vehicleId) {
  return (links || []).filter((row) => row.vehicleId === vehicleId);
}

export function primaryDriverForVehicle(links = [], vehicleId) {
  return driversForVehicle(links, vehicleId).find((row) => row.primary) || null;
}

function equipmentCompatible(load = {}, vehicle = {}) {
  const loadBody = String(load.bodyType || "").toLowerCase();
  const vehicleBody = String(vehicle.bodyType || vehicle.equipmentType || "").toLowerCase();
  if (!loadBody || !vehicleBody) return true;
  if (loadBody === vehicleBody) return true;
  const loadItem = getCatalogItem(loadBody);
  const vehicleItem = getCatalogItem(vehicleBody);
  if (loadItem && vehicleItem && loadItem.group === vehicleItem.group) return true;
  const loadSize = String(load.vehicleSize || "").toLowerCase();
  const vehicleSize = String(vehicle.vehicleSize || "").toLowerCase();
  if (loadSize && vehicleSize && loadSize === vehicleSize) return true;
  if (loadSize === "van" && /van|sprinter/.test(vehicleBody + vehicleSize)) return true;
  return false;
}

/**
 * Sanity-check a vehicle + driver against a job's equipment and ADR requirements.
 * @param {{ load?: object, vehicle?: object, driver?: object, carrierQualifications?: object }} input
 */
export function evaluateJobAssignment(input = {}) {
  const load = input.load || {};
  const vehicle = input.vehicle ? normalizeVehicle(input.vehicle) : null;
  const driver = input.driver ? normalizeDriver(input.driver) : null;
  const reasons = [];

  if (!vehicle) reasons.push({ code: "VEHICLE_REQUIRED", message: "Select a vehicle for this job." });
  if (!driver) reasons.push({ code: "DRIVER_REQUIRED", message: "Select a driver for this job." });
  if (vehicle && vehicle.active === false) reasons.push({ code: "VEHICLE_INACTIVE", message: `${vehicle.registration} is inactive.` });
  if (driver && driver.active === false) reasons.push({ code: "DRIVER_INACTIVE", message: `${driver.fullName} is inactive.` });
  if (vehicle && load.region && vehicle.region && load.region !== vehicle.region) {
    reasons.push({ code: "VEHICLE_REGION", message: `${vehicle.registration} is registered for ${vehicle.region}, not ${load.region}.` });
  }
  if (driver && load.region && driver.region && load.region !== driver.region) {
    reasons.push({ code: "DRIVER_REGION", message: `${driver.fullName} is registered for ${driver.region}, not ${load.region}.` });
  }
  if (vehicle && !equipmentCompatible(load, vehicle)) {
    reasons.push({
      code: "EQUIPMENT_MISMATCH",
      message: `${vehicle.registration} (${catalogLabel(vehicle.bodyType) || vehicle.bodyType}) does not match the job equipment ${catalogLabel(load.bodyType) || load.bodyType || load.vehicleSize}.`,
    });
  }

  const qualifications = driver
    ? driverQualifications(driver)
    : normalizeQualifications(input.carrierQualifications || {});
  const qualification = evaluateCarrierQualification({ ...load, region: load.region || vehicle?.region || driver?.region }, qualifications);
  if (!qualification.ok) {
    qualification.reasons.forEach((reason) => reasons.push({ code: reason.code, message: reason.message }));
  }

  return {
    ok: reasons.length === 0,
    code: reasons.length ? FLEET_ASSIGNMENT_CODE : null,
    reasons,
    qualification,
    vehicle,
    driver,
  };
}

/**
 * @param {object} state
 * @param {{ orderId?: string, loadId?: string, vehicleId?: string, driverId?: string }} [input]
 */
export function assignJobResources(state = {}, input = {}) {
  const vehicles = state.fleetVehicles || state.vehicles || [];
  const drivers = state.drivers || [];
  const vehicle = vehicles.find((row) => row.id === input.vehicleId);
  const driver = drivers.find((row) => row.id === input.driverId);
  const load = (state.loads || []).find((row) => row.id === input.loadId)
    || (state.orders || []).find((row) => row.id === input.orderId)
    || {};
  const check = evaluateJobAssignment({ load: { ...load, region: load.region || state.region }, vehicle, driver });
  if (!check.ok) return { ok: false, errors: check.reasons.map((reason) => reason.message), check };

  const order = (state.orders || []).find((row) => row.id === input.orderId || row.loadId === input.loadId);
  const assignment = {
    id: `ASG-${Date.now().toString(36)}`,
    region: state.region || load.region,
    orderId: order?.id || input.orderId || "",
    loadId: input.loadId || order?.loadId || load.id || "",
    transportId: `TR-${vehicle.registration}`,
    vehicleId: vehicle.id,
    driverId: driver.id,
    driver: driver.fullName,
    vehicleReg: vehicle.registration,
    status: "assigned",
    eta: order?.eta || "",
    assignedAt: new Date().toISOString(),
    stops: [
      { type: "loading", city: load.originCity, country: load.originCountry, postcode: load.originPostcode, window: load.loadingDate || "" },
      { type: "unloading", city: load.destCity, country: load.destCountry, postcode: load.destPostcode, window: "" },
    ].filter((stop) => stop.city || stop.country),
  };

  const assignments = [assignment, ...(state.assignments || []).filter((row) => row.orderId !== assignment.orderId && row.loadId !== assignment.loadId)];
  const transports = [
    {
      id: assignment.transportId,
      region: assignment.region,
      scope: "assigned",
      loadId: assignment.loadId,
      vehicleReg: vehicle.registration,
      driver: driver.fullName,
      reference: assignment.loadId,
      eta: assignment.eta,
      nextOp: "Depart",
      delayMin: 0,
      lat: 0,
      lon: 0,
      status: "assigned",
    },
    ...(state.transports || []).filter((row) => row.loadId !== assignment.loadId),
  ];
  const orders = (state.orders || []).map((row) =>
    row.id === assignment.orderId || row.loadId === assignment.loadId
      ? {
        ...row,
        vehicleId: vehicle.id,
        driverId: driver.id,
        vehicleReg: vehicle.registration,
        driverName: driver.fullName,
        status: row.status === "confirmed" ? "assigned" : row.status,
        milestones: [...new Set([...(row.milestones || []), "assigned"])],
      }
      : row,
  );

  return { ok: true, assignment, state: { ...state, assignments, transports, orders }, check };
}
