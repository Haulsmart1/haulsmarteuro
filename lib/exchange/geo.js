/** Approximate city / postcode coordinates used by the offline route engine. */
export const PLACES = {
  "GB:B24": { city: "Birmingham", country: "GB", lat: 52.512, lon: -1.825, postcode: "B24" },
  "GB:LS10": { city: "Leeds", country: "GB", lat: 53.76, lon: -1.53, postcode: "LS10" },
  "GB:BS11": { city: "Bristol", country: "GB", lat: 51.5, lon: -2.68, postcode: "BS11" },
  "GB:M17": { city: "Manchester", country: "GB", lat: 53.47, lon: -2.3, postcode: "M17" },
  "GB:E16": { city: "London", country: "GB", lat: 51.51, lon: 0.03, postcode: "E16" },
  "GB:G51": { city: "Glasgow", country: "GB", lat: 55.86, lon: -4.3, postcode: "G51" },
  "FR:59000": { city: "Lille", country: "FR", lat: 50.63, lon: 3.06, postcode: "59000" },
  "FR:69007": { city: "Lyon", country: "FR", lat: 45.75, lon: 4.84, postcode: "69007" },
  "FR:13000": { city: "Marseille", country: "FR", lat: 43.3, lon: 5.37, postcode: "13000" },
  "NL:3011": { city: "Rotterdam", country: "NL", lat: 51.92, lon: 4.48, postcode: "3011" },
  "BE:2000": { city: "Antwerp", country: "BE", lat: 51.22, lon: 4.4, postcode: "2000" },
  "DE:20095": { city: "Hamburg", country: "DE", lat: 53.55, lon: 10.0, postcode: "20095" },
  "DE:80331": { city: "Munich", country: "DE", lat: 48.14, lon: 11.58, postcode: "80331" },
  "DE:50667": { city: "Cologne", country: "DE", lat: 50.94, lon: 6.96, postcode: "50667" },
  "IT:36061": { city: "Bassano del Grappa", country: "IT", lat: 45.766, lon: 11.734, postcode: "36061" },
  "IT:20121": { city: "Milan", country: "IT", lat: 45.47, lon: 9.19, postcode: "20121" },
  "PL:03-044": { city: "Warsaw", country: "PL", lat: 52.25, lon: 21.03, postcode: "03-044" },
  "PL:00-001": { city: "Warsaw", country: "PL", lat: 52.23, lon: 21.01, postcode: "00-001" },
  "PL:80-001": { city: "Gdansk", country: "PL", lat: 54.35, lon: 18.65, postcode: "80-001" },
  "ES:28001": { city: "Madrid", country: "ES", lat: 40.42, lon: -3.7, postcode: "28001" },
  "ES:08001": { city: "Barcelona", country: "ES", lat: 41.38, lon: 2.17, postcode: "08001" },
  "CZ:11000": { city: "Prague", country: "CZ", lat: 50.08, lon: 14.44, postcode: "11000" },
  "RO:010011": { city: "Bucharest", country: "RO", lat: 44.43, lon: 26.1, postcode: "010011" },
  "LT:01100": { city: "Vilnius", country: "LT", lat: 54.69, lon: 25.28, postcode: "01100" },
  "AT:1010": { city: "Vienna", country: "AT", lat: 48.21, lon: 16.37, postcode: "1010" },
  "HU:1051": { city: "Budapest", country: "HU", lat: 47.5, lon: 19.04, postcode: "1051" },
  "US:75201": { city: "Dallas", country: "US", state: "TX", lat: 32.79, lon: -96.8, postcode: "75201" },
  "US:60601": { city: "Chicago", country: "US", state: "IL", lat: 41.88, lon: -87.63, postcode: "60601" },
  "US:90012": { city: "Los Angeles", country: "US", state: "CA", lat: 34.05, lon: -118.25, postcode: "90012" },
  "US:30303": { city: "Atlanta", country: "US", state: "GA", lat: 33.75, lon: -84.39, postcode: "30303" },
  "US:07030": { city: "Hoboken", country: "US", state: "NJ", lat: 40.74, lon: -74.03, postcode: "07030" },
  "US:98101": { city: "Seattle", country: "US", state: "WA", lat: 47.61, lon: -122.33, postcode: "98101" },
  "SG:018956": { city: "Singapore", country: "SG", lat: 1.28, lon: 103.85, postcode: "018956" },
  "MY:50000": { city: "Kuala Lumpur", country: "MY", lat: 3.14, lon: 101.69, postcode: "50000" },
  "JP:100-0001": { city: "Tokyo", country: "JP", lat: 35.68, lon: 139.76, postcode: "100-0001" },
  "CN:200000": { city: "Shanghai", country: "CN", lat: 31.23, lon: 121.47, postcode: "200000" },
  "AE:00000": { city: "Dubai", country: "AE", lat: 25.2, lon: 55.27, postcode: "00000" },
  "IN:400001": { city: "Mumbai", country: "IN", lat: 18.93, lon: 72.83, postcode: "400001" },
  "TH:10110": { city: "Bangkok", country: "TH", lat: 13.74, lon: 100.56, postcode: "10110" },
  "AU:2000": { city: "Sydney", country: "AU", state: "NSW", lat: -33.87, lon: 151.21, postcode: "2000" },
  "AU:3000": { city: "Melbourne", country: "AU", state: "VIC", lat: -37.81, lon: 144.96, postcode: "3000" },
  "AU:4000": { city: "Brisbane", country: "AU", state: "QLD", lat: -27.47, lon: 153.03, postcode: "4000" },
  "AU:5000": { city: "Adelaide", country: "AU", state: "SA", lat: -34.93, lon: 138.6, postcode: "5000" },
  "AU:6000": { city: "Perth", country: "AU", state: "WA", lat: -31.95, lon: 115.86, postcode: "6000" },
};

const CITY_INDEX = Object.values(PLACES).reduce((acc, place) => {
  acc[place.city.toLowerCase()] = place;
  acc[place.postcode.toLowerCase()] = place;
  acc[`${place.country}:${place.postcode}`.toLowerCase()] = place;
  if (place.state) acc[`${place.state} ${place.postcode}`.toLowerCase()] = place;
  if (place.state) acc[place.state.toLowerCase()] = place;
  return acc;
}, /** @type {Record<string, typeof PLACES[keyof typeof PLACES]>} */ ({}));

/**
 * @param {string} query
 * @param {string} [country]
 */
export function resolvePlace(query, country) {
  const raw = String(query || "").trim();
  if (!raw) return null;
  const key = country ? `${country}:${raw}`.toLowerCase() : raw.toLowerCase();
  if (CITY_INDEX[key]) return CITY_INDEX[key];
  if (CITY_INDEX[raw.toLowerCase()]) return CITY_INDEX[raw.toLowerCase()];
  const compact = raw.replace(/\s+/g, "").toLowerCase();
  const found = Object.values(PLACES).find(
    (place) =>
      place.postcode.replace(/\s+/g, "").toLowerCase() === compact ||
      place.city.toLowerCase() === raw.toLowerCase(),
  );
  return found || null;
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Road distance estimate: haversine * 1.27 European detour factor.
 * @param {{lat:number, lon:number}} a
 * @param {{lat:number, lon:number}} b
 */
export function roadDistanceKm(a, b) {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  const crow = 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.round(crow * 1.27);
}

/**
 * @param {Array<{country?: string, postcode?: string, city?: string, lat?: number, lon?: number}>} stops
 */
export function routeDistanceKm(stops) {
  const resolved = (stops || [])
    .map((stop) => {
      if (Number.isFinite(stop.lat) && Number.isFinite(stop.lon)) return stop;
      return resolvePlace(stop.postcode || stop.city || "", stop.country);
    })
    .filter(Boolean);
  if (resolved.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < resolved.length; i += 1) {
    total += roadDistanceKm(/** @type {{lat:number, lon:number}} */ (resolved[i - 1]), /** @type {{lat:number, lon:number}} */ (resolved[i]));
  }
  return total;
}

/**
 * @param {string} origin
 * @param {string} destination
 */
export function estimateRoute(origin, destination) {
  const from = resolvePlace(origin);
  const to = resolvePlace(destination);
  if (!from || !to) {
    return {
      ok: false,
      origin: from,
      destination: to,
      distanceKm: 0,
      message: "Add a recognised city or postcode to calculate the route.",
    };
  }
  const distanceKm = roadDistanceKm(from, to);
  const hours = Math.max(1, Math.round((distanceKm / 68) * 10) / 10);
  const restrictions = [];
  if (from.country !== to.country) restrictions.push("International cabotage / cross-border rules apply after unloading.");
  if (["AT", "CZ", "DE"].includes(from.country) || ["AT", "CZ", "DE"].includes(to.country)) {
    restrictions.push("Check weekend HGV driving bans on the planned corridor.");
  }
  if (from.country === "US" || to.country === "US") {
    restrictions.push("Confirm FMCSA HOS remaining drive time and any state permit for oversize freight.");
  }
  if (from.country === "AU" || to.country === "AU") {
    restrictions.push("Check NHVR mass/dimension limits and Chain of Responsibility duties for this corridor.");
  }
  if (["SG", "MY", "TH", "AE"].includes(from.country) || ["SG", "MY", "TH", "AE"].includes(to.country)) {
    restrictions.push("Confirm cross-border customs permits and IMDG paperwork before dispatch.");
  }
  return {
    ok: true,
    origin: from,
    destination: to,
    distanceKm,
    durationHours: hours,
    restrictions,
    polyline: [from, to],
  };
}
