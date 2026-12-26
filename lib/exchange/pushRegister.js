export const PUSH_PREF_KEYS = [
  "matchingLoads",
  "counterOffers",
  "acceptedOffers",
  "deliveryAlerts",
];

export const DEFAULT_PUSH_PREFS = {
  matchingLoads: true,
  counterOffers: true,
  acceptedOffers: true,
  deliveryAlerts: true,
};

const PLATFORMS = ["ios", "android", "web"];

/**
 * @param {Record<string, unknown>} [prefs]
 */
export function normalizePushPrefs(prefs = {}) {
  const next = { ...DEFAULT_PUSH_PREFS };
  for (const key of PUSH_PREF_KEYS) {
    if (typeof prefs[key] === "boolean") next[key] = prefs[key];
  }
  return next;
}

/**
 * @param {Record<string, unknown>} body
 */
export function validatePushRegistration(body = {}) {
  const errors = [];
  const token = String(body.token || body.deviceToken || "").trim();
  if (token.length < 8) errors.push("A device token of at least 8 characters is required.");
  if (token.length > 4096) errors.push("Device token is too long.");
  const platform = String(body.platform || "web").toLowerCase();
  if (!PLATFORMS.includes(platform)) errors.push("platform must be ios, android or web.");
  const prefs = normalizePushPrefs(body.prefs && typeof body.prefs === "object" ? /** @type {Record<string, unknown>} */ (body.prefs) : {});
  return {
    ok: errors.length === 0,
    errors,
    registration: errors.length
      ? null
      : {
          token,
          platform,
          prefs,
          userId: String(body.userId || "").trim(),
          region: String(body.region || "uk-eu"),
          registeredAt: new Date().toISOString(),
        },
  };
}

/**
 * @param {string} event
 * @param {ReturnType<typeof normalizePushPrefs>} prefs
 */
export function shouldNotify(event, prefs = DEFAULT_PUSH_PREFS) {
  const map = {
    matching_load: "matchingLoads",
    counter_offer: "counterOffers",
    accepted_offer: "acceptedOffers",
    delivery: "deliveryAlerts",
  };
  const key = map[event];
  if (!key) return false;
  return Boolean(prefs[key]);
}
