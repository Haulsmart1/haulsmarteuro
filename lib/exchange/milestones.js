/** Driver transport status milestones, in required order. */
export const DRIVER_MILESTONES = [
  "assigned",
  "en_route",
  "arrived_collection",
  "loaded",
  "arrived_delivery",
  "pod_completed",
];

export const DRIVER_MILESTONE_LABELS = {
  assigned: "Assigned",
  en_route: "En Route",
  arrived_collection: "Arrived Collection",
  loaded: "Loaded",
  arrived_delivery: "Arrived Delivery",
  pod_completed: "POD Completed",
};

const ALIASES = {
  assigned: "assigned",
  confirmed: "assigned",
  en_route: "en_route",
  "en-route": "en_route",
  enroute: "en_route",
  loading: "arrived_collection",
  arrived_loading: "arrived_collection",
  "arrived-loading": "arrived_collection",
  arrived_collection: "arrived_collection",
  "arrived-collection": "arrived_collection",
  loaded: "loaded",
  "in-transit": "loaded",
  in_transit: "loaded",
  intransit: "loaded",
  arrived_unloading: "arrived_delivery",
  "arrived-unloading": "arrived_delivery",
  unloading: "arrived_delivery",
  arrived_delivery: "arrived_delivery",
  "arrived-delivery": "arrived_delivery",
  delivered: "pod_completed",
  invoiced: "pod_completed",
  pod_completed: "pod_completed",
  "pod-completed": "pod_completed",
  pod: "pod_completed",
};

/** @param {string} [status] */
export function normalizeMilestone(status) {
  const key = String(status || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  return ALIASES[key] || "";
}

/** @param {string} [status] */
export function milestoneLabel(status) {
  const id = normalizeMilestone(status);
  return DRIVER_MILESTONE_LABELS[id] || "Assigned";
}

/** @param {string} [status] */
export function nextMilestone(status) {
  const current = normalizeMilestone(status) || "assigned";
  const index = DRIVER_MILESTONES.indexOf(current);
  if (index < 0 || index >= DRIVER_MILESTONES.length - 1) return null;
  return DRIVER_MILESTONES[index + 1];
}

/**
 * Advance one step, or jump only to the immediate next milestone.
 * @param {string} current
 * @param {string} [requested]
 */
export function transitionMilestone(current, requested) {
  const from = normalizeMilestone(current) || "assigned";
  const expected = nextMilestone(from);
  if (!expected) {
    return { ok: false, error: "This load already has a completed ePOD.", from, to: from };
  }
  const to = requested ? normalizeMilestone(requested) : expected;
  if (!to) return { ok: false, error: "Unknown transport status.", from, to: from };
  if (to !== expected) {
    return {
      ok: false,
      error: `Next status must be ${DRIVER_MILESTONE_LABELS[expected]}.`,
      from,
      to: from,
      expected,
    };
  }
  return {
    ok: true,
    from,
    to,
    label: DRIVER_MILESTONE_LABELS[to],
    complete: to === "pod_completed",
  };
}

/** @param {string} [status] */
export function isTerminalMilestone(status) {
  return normalizeMilestone(status) === "pod_completed";
}

/**
 * Map a driver milestone onto dispatcher tracking copy.
 * @param {string} status
 */
export function trackingCopyForMilestone(status) {
  const id = normalizeMilestone(status) || "assigned";
  return {
    assigned: { nextOp: "Depart", orderStatus: "confirmed" },
    en_route: { nextOp: "Collect", orderStatus: "en-route" },
    arrived_collection: { nextOp: "Load", orderStatus: "loading" },
    loaded: { nextOp: "Deliver", orderStatus: "loaded" },
    arrived_delivery: { nextOp: "POD", orderStatus: "unloading" },
    pod_completed: { nextOp: "Complete", orderStatus: "delivered" },
  }[id];
}
