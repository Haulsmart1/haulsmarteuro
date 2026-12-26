/** Driver transport status milestones, in required order. */
export const DRIVER_MILESTONES = [
  "assigned",
  "arrived_loading",
  "loaded",
  "in_transit",
  "arrived_unloading",
  "delivered",
];

export const DRIVER_MILESTONE_LABELS = {
  assigned: "Assigned",
  arrived_loading: "Arrived Loading",
  loaded: "Loaded",
  in_transit: "In Transit",
  arrived_unloading: "Arrived Unloading",
  delivered: "Delivered",
};

const ALIASES = {
  assigned: "assigned",
  confirmed: "assigned",
  loading: "arrived_loading",
  arrived_loading: "arrived_loading",
  "arrived-loading": "arrived_loading",
  loaded: "loaded",
  "in-transit": "in_transit",
  in_transit: "in_transit",
  intransit: "in_transit",
  arrived_unloading: "arrived_unloading",
  "arrived-unloading": "arrived_unloading",
  unloading: "arrived_unloading",
  delivered: "delivered",
  invoiced: "delivered",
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
    return { ok: false, error: "This load is already delivered.", from, to: from };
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
    complete: to === "delivered",
  };
}

/** @param {string} [status] */
export function isTerminalMilestone(status) {
  return normalizeMilestone(status) === "delivered";
}

/**
 * Map a driver milestone onto dispatcher tracking copy.
 * @param {string} status
 */
export function trackingCopyForMilestone(status) {
  const id = normalizeMilestone(status) || "assigned";
  return {
    assigned: { nextOp: "Load", orderStatus: "confirmed" },
    arrived_loading: { nextOp: "Load", orderStatus: "loading" },
    loaded: { nextOp: "Depart", orderStatus: "loaded" },
    in_transit: { nextOp: "Unload", orderStatus: "in-transit" },
    arrived_unloading: { nextOp: "Unload", orderStatus: "unloading" },
    delivered: { nextOp: "Complete", orderStatus: "delivered" },
  }[id];
}
