import { randomUUID } from "node:crypto";
import { isPersistentStore, query } from "../db.js";
import { seedWorkspace } from "./seed.js";
import { defaultSettingsForRegion } from "./regions.js";

function defaultWidgets() {
  return {
    agedOffers: true,
    fx: true,
    ratings: true,
    unrated: true,
    schedule: true,
    topCarriers: true,
    liability: true,
  };
}

const memory = {
  loads: new Map(),
  vehicles: new Map(),
  orders: new Map(),
  threads: new Map(),
  messages: new Map(),
  counterOffers: new Map(),
  workspaces: new Map(),
  pings: [],
  latestPing: new Map(),
  pushTokens: new Map(),
  reports: [],
  blocks: new Map(),
};

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function workspaceKey(userId, region) {
  return `${userId}:${region}`;
}

export function resetExchangeMemory() {
  memory.loads.clear();
  memory.vehicles.clear();
  memory.orders.clear();
  memory.threads.clear();
  memory.messages.clear();
  memory.counterOffers.clear();
  memory.workspaces.clear();
  memory.pings = [];
  memory.latestPing.clear();
  memory.pushTokens.clear();
  memory.reports = [];
  memory.blocks.clear();
}

function emptyWorkspace(region, extras = {}) {
  return {
    region,
    loads: [],
    carriers: extras.carriers || [],
    vehicleOffers: [],
    orders: [],
    transports: [],
    assignments: [],
    notificationPrefs: {
      matchingLoads: true,
      counterOffers: true,
      acceptedOffers: true,
      deliveryAlerts: true,
    },
    contractors: extras.contractors || [],
    lanes: [],
    threads: [],
    counterOffers: [],
    documents: [],
    carrierQualifications: extras.carrierQualifications || {
      operator_licence: false,
      international_operator_licence: false,
      adr_classes: [],
      adr_class_1: false,
      adr_class_7: false,
      van_only: true,
    },
    fleet: [],
    fleetVehicles: [],
    drivers: [],
    vehicleDriverLinks: [],
    invoices: [],
    epods: [],
    ratings: { d30: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }, unrated: 0 },
    fx: {},
    settings: defaultSettingsForRegion(region),
    widgets: defaultWidgets(),
    demo: false,
    persistent: isPersistentStore(),
  };
}

function blockedSet(userId) {
  return memory.blocks.get(userId) || new Set();
}

export async function listLoads(region, viewerId) {
  if (isPersistentStore()) {
    const result = await query(
      `SELECT payload FROM hs_exchange_loads
        WHERE region = $1 AND status = 'open' AND public_exchange = true
          AND ($2::uuid IS NULL OR owner_id IS NULL OR owner_id NOT IN (
            SELECT blocked_id FROM hs_user_blocks WHERE blocker_id = $2
          ))
        ORDER BY created_at DESC
        LIMIT 200`,
      [region, viewerId || null],
    );
    return result.rows.map((row) => row.payload);
  }
  const blocked = blockedSet(viewerId);
  return [...memory.loads.values()]
    .filter((load) => load.region === region && load.status !== "removed" && load.publicExchange !== false)
    .filter((load) => !load.ownerId || !blocked.has(load.ownerId))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function listVehicles(region, viewerId) {
  if (isPersistentStore()) {
    const result = await query(
      `SELECT payload FROM hs_exchange_vehicles
        WHERE region = $1 AND archived = false
          AND ($2::uuid IS NULL OR owner_id IS NULL OR owner_id NOT IN (
            SELECT blocked_id FROM hs_user_blocks WHERE blocker_id = $2
          ))
        ORDER BY created_at DESC
        LIMIT 200`,
      [region, viewerId || null],
    );
    return result.rows.map((row) => row.payload);
  }
  const blocked = blockedSet(viewerId);
  return [...memory.vehicles.values()]
    .filter((row) => row.region === region && !row.archived)
    .filter((row) => !row.ownerId || !blocked.has(row.ownerId));
}

export async function insertLoad(load, ownerId) {
  const record = {
    ...load,
    id: load.id || `L-${randomUUID()}`,
    ownerId: ownerId || null,
    status: load.status || "open",
    createdAt: load.createdAt || new Date().toISOString(),
    publicExchange: load.publicExchange !== false,
  };
  if (isPersistentStore()) {
    await query(
      `INSERT INTO hs_exchange_loads (id, owner_id, region, status, public_exchange, payload)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
      [record.id, ownerId, record.region, record.status, record.publicExchange, JSON.stringify(record)],
    );
    return record;
  }
  memory.loads.set(record.id, record);
  return record;
}

export async function insertVehicle(vehicle, ownerId) {
  const record = {
    ...vehicle,
    id: vehicle.id || `V-${randomUUID()}`,
    ownerId: ownerId || null,
    archived: Boolean(vehicle.archived),
    createdAt: vehicle.createdAt || new Date().toISOString(),
  };
  if (isPersistentStore()) {
    await query(
      `INSERT INTO hs_exchange_vehicles (id, owner_id, region, archived, payload)
       VALUES ($1,$2,$3,$4,$5::jsonb)`,
      [record.id, ownerId, record.region, record.archived, JSON.stringify(record)],
    );
    return record;
  }
  memory.vehicles.set(record.id, record);
  return record;
}

export async function getWorkspace(userId, region) {
  const loads = await listLoads(region, userId);
  const vehicles = await listVehicles(region, userId);
  if (isPersistentStore()) {
    const saved = await query(
      `SELECT payload FROM hs_exchange_workspaces WHERE user_id = $1 AND region = $2`,
      [userId, region],
    );
    const orders = await query(
      `SELECT payload FROM hs_exchange_orders WHERE region = $1 AND (shipper_id = $2 OR carrier_id = $2) ORDER BY created_at DESC`,
      [region, userId],
    );
    const threads = await query(
      `SELECT t.id, t.payload, COALESCE(json_agg(m.payload ORDER BY m.created_at) FILTER (WHERE m.id IS NOT NULL), '[]') AS messages
         FROM hs_exchange_threads t
         LEFT JOIN hs_exchange_messages m ON m.thread_id = t.id
        WHERE t.region = $1 AND ($2 = ANY (t.participant_ids) OR t.owner_id = $2)
        GROUP BY t.id, t.payload
        ORDER BY t.created_at DESC`,
      [region, userId],
    );
    const offers = await query(
      `SELECT payload FROM hs_exchange_counter_offers WHERE region = $1 AND (carrier_id = $2 OR owner_id = $2) ORDER BY created_at DESC`,
      [region, userId],
    );
    const base = emptyWorkspace(region, saved.rows[0]?.payload || {});
    return {
      ...base,
      ...(saved.rows[0]?.payload || {}),
      region,
      loads,
      vehicleOffers: vehicles,
      orders: orders.rows.map((row) => row.payload),
      threads: threads.rows.map((row) => ({ ...(row.payload || {}), id: row.id, messages: row.messages || [] })),
      counterOffers: offers.rows.map((row) => row.payload),
      demo: false,
      persistent: true,
    };
  }
  const saved = memory.workspaces.get(workspaceKey(userId, region)) || {};
  const orders = [...memory.orders.values()].filter((row) => row.region === region && (row.shipperId === userId || row.carrierId === userId || row.ownerId === userId));
  const threads = [...memory.threads.values()]
    .filter((row) => row.region === region && (row.ownerId === userId || (row.participantIds || []).includes(userId)))
    .map((row) => ({ ...row, messages: memory.messages.get(row.id) || row.messages || [] }));
  const offers = [...memory.counterOffers.values()].filter((row) => row.region === region && (row.carrierId === userId || row.ownerId === userId));
  return {
    ...emptyWorkspace(region),
    ...saved,
    region,
    loads,
    vehicleOffers: vehicles,
    orders,
    threads,
    counterOffers: offers,
    demo: false,
    persistent: false,
  };
}

export async function saveWorkspace(userId, region, payload) {
  const safe = { ...(payload || {}), region, loads: undefined, demo: false };
  delete safe.loads;
  if (isPersistentStore()) {
    await query(
      `INSERT INTO hs_exchange_workspaces (user_id, region, payload, updated_at)
       VALUES ($1,$2,$3::jsonb, now())
       ON CONFLICT (user_id, region) DO UPDATE SET payload = EXCLUDED.payload, updated_at = now()`,
      [userId, region, JSON.stringify(safe)],
    );
    return getWorkspace(userId, region);
  }
  memory.workspaces.set(workspaceKey(userId, region), clone(safe));
  return getWorkspace(userId, region);
}

export async function saveOrder(order, userId) {
  const record = { ...order, ownerId: userId, shipperId: order.shipperId || userId };
  if (isPersistentStore()) {
    await query(
      `INSERT INTO hs_exchange_orders (id, load_id, shipper_id, carrier_id, region, payload)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb)
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, carrier_id = EXCLUDED.carrier_id`,
      [record.id, record.loadId || null, record.shipperId, record.carrierId || null, record.region, JSON.stringify(record)],
    );
    return record;
  }
  memory.orders.set(record.id, record);
  return record;
}

export async function saveCounterOffer(offer, userId) {
  const record = { ...offer, carrierId: offer.carrierId || userId, ownerId: offer.ownerId || userId };
  if (isPersistentStore()) {
    await query(
      `INSERT INTO hs_exchange_counter_offers (id, load_id, owner_id, carrier_id, region, payload)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb)
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload`,
      [record.id, record.loadId, record.ownerId, record.carrierId, record.region, JSON.stringify(record)],
    );
    return record;
  }
  memory.counterOffers.set(record.id, record);
  return record;
}

export async function ensureThread({ region, loadId, ownerId, counterparty, counterpartyId }) {
  const existing = [...(isPersistentStore() ? [] : memory.threads.values())]
    .find((row) => row.region === region && row.loadId === loadId && row.ownerId === ownerId);
  if (!isPersistentStore() && existing) return { ...existing, messages: memory.messages.get(existing.id) || [] };
  const id = `TH-${randomUUID()}`;
  const thread = {
    id,
    region,
    loadId,
    ownerId,
    counterparty: counterparty || "Counterparty",
    participantIds: [ownerId, counterpartyId].filter(Boolean),
    language: "en",
    messages: [],
    createdAt: new Date().toISOString(),
  };
  if (isPersistentStore()) {
    const found = await query(
      `SELECT id, payload FROM hs_exchange_threads WHERE region = $1 AND load_id = $2 AND owner_id = $3 LIMIT 1`,
      [region, loadId, ownerId],
    );
    if (found.rows[0]) {
      const messages = await query(`SELECT payload FROM hs_exchange_messages WHERE thread_id = $1 ORDER BY created_at`, [found.rows[0].id]);
      return { ...(found.rows[0].payload || {}), id: found.rows[0].id, messages: messages.rows.map((row) => row.payload) };
    }
    await query(
      `INSERT INTO hs_exchange_threads (id, load_id, owner_id, region, participant_ids, payload)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
      [id, loadId, ownerId, region, thread.participantIds, JSON.stringify(thread)],
    );
    return thread;
  }
  memory.threads.set(id, thread);
  memory.messages.set(id, []);
  return thread;
}

export async function addMessage({ threadId, senderId, text, from }) {
  const message = {
    id: `m-${randomUUID()}`,
    from: from || "you",
    senderId,
    text: String(text || "").slice(0, 4000),
    at: new Date().toISOString(),
  };
  if (isPersistentStore()) {
    await query(
      `INSERT INTO hs_exchange_messages (id, thread_id, sender_id, payload) VALUES ($1,$2,$3,$4::jsonb)`,
      [message.id, threadId, senderId, JSON.stringify(message)],
    );
    return message;
  }
  const list = memory.messages.get(threadId) || [];
  list.push(message);
  memory.messages.set(threadId, list);
  return message;
}

export async function saveDriverPing(ping, userId) {
  const record = { ...ping, driverId: userId, recordedAt: ping.recordedAt || new Date().toISOString() };
  if (isPersistentStore()) {
    await query(
      `INSERT INTO hs_driver_pings (transport_id, order_id, driver_id, region, lat, lon, accuracy_m, heading, speed_mps, status, eta, recorded_at, payload)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb)`,
      [
        record.transportId, record.orderId || null, userId, record.region, record.lat, record.lon,
        record.accuracyM, record.heading, record.speedMps, record.status || null, record.eta || null,
        record.recordedAt, JSON.stringify(record),
      ],
    );
    return record;
  }
  memory.pings.push(record);
  memory.latestPing.set(record.transportId, record);
  if (memory.pings.length > 2000) memory.pings.shift();
  return record;
}

export async function latestDriverPing(transportId, userId) {
  if (isPersistentStore()) {
    const result = transportId
      ? await query(
        `SELECT payload FROM hs_driver_pings WHERE transport_id = $1 AND driver_id = $2 ORDER BY recorded_at DESC LIMIT 1`,
        [transportId, userId],
      )
      : await query(
        `SELECT DISTINCT ON (transport_id) payload FROM hs_driver_pings WHERE driver_id = $1 ORDER BY transport_id, recorded_at DESC`,
        [userId],
      );
    return transportId ? result.rows[0]?.payload || null : result.rows.map((row) => row.payload);
  }
  if (transportId) {
    const latest = memory.latestPing.get(transportId);
    return latest && latest.driverId === userId ? latest : null;
  }
  return [...memory.latestPing.values()].filter((row) => row.driverId === userId);
}

export async function savePushRegistration(registration, userId) {
  const record = { ...registration, userId, registeredAt: new Date().toISOString() };
  if (isPersistentStore()) {
    await query(
      `INSERT INTO hs_push_tokens (user_id, token, platform, region, prefs, updated_at)
       VALUES ($1,$2,$3,$4,$5::jsonb, now())
       ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform,
         region = EXCLUDED.region, prefs = EXCLUDED.prefs, updated_at = now()`,
      [userId, record.token, record.platform, record.region, JSON.stringify(record.prefs || {})],
    );
    return record;
  }
  memory.pushTokens.set(record.token, record);
  return record;
}

export async function reportContent({ reporterId, targetType, targetId, reason, details }) {
  const record = {
    id: randomUUID(),
    reporterId,
    targetType,
    targetId,
    reason: String(reason || "other").slice(0, 80),
    details: String(details || "").slice(0, 2000),
    status: "open",
    createdAt: new Date().toISOString(),
  };
  if (isPersistentStore()) {
    await query(
      `INSERT INTO hs_content_reports (id, reporter_id, target_type, target_id, reason, details, status)
       VALUES ($1,$2,$3,$4,$5,$6,'open')`,
      [record.id, reporterId, targetType, targetId, record.reason, record.details],
    );
    return record;
  }
  memory.reports.push(record);
  return record;
}

export async function blockUser({ blockerId, blockedId }) {
  if (!blockerId || !blockedId || blockerId === blockedId) {
    return { ok: false, error: "Choose another account to block." };
  }
  if (isPersistentStore()) {
    await query(
      `INSERT INTO hs_user_blocks (blocker_id, blocked_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [blockerId, blockedId],
    );
    return { ok: true };
  }
  const set = memory.blocks.get(blockerId) || new Set();
  set.add(blockedId);
  memory.blocks.set(blockerId, set);
  return { ok: true };
}

export async function listBlocks(userId) {
  if (isPersistentStore()) {
    const result = await query(`SELECT blocked_id FROM hs_user_blocks WHERE blocker_id = $1`, [userId]);
    return result.rows.map((row) => row.blocked_id);
  }
  return [...blockedSet(userId)];
}

export async function deleteUserExchangeData(userId) {
  if (isPersistentStore()) {
    await query(`UPDATE hs_exchange_loads SET status = 'removed', public_exchange = false, payload = payload || '{"status":"removed"}'::jsonb WHERE owner_id = $1`, [userId]);
    await query(`DELETE FROM hs_exchange_vehicles WHERE owner_id = $1`, [userId]);
    await query(`DELETE FROM hs_exchange_workspaces WHERE user_id = $1`, [userId]);
    await query(`DELETE FROM hs_exchange_messages WHERE sender_id = $1`, [userId]);
    await query(`DELETE FROM hs_driver_pings WHERE driver_id = $1`, [userId]);
    await query(`DELETE FROM hs_push_tokens WHERE user_id = $1`, [userId]);
    await query(`DELETE FROM hs_user_blocks WHERE blocker_id = $1 OR blocked_id = $1`, [userId]);
    return;
  }
  for (const [id, load] of memory.loads) {
    if (load.ownerId === userId) memory.loads.set(id, { ...load, status: "removed", publicExchange: false });
  }
  memory.workspaces.delete(workspaceKey(userId, "uk-eu"));
  memory.blocks.delete(userId);
}

export function demoSeedAllowed(env = process.env) {
  return env.HAULSMART_EXCHANGE_DEMO === "1";
}

export function demoWorkspace(region) {
  const seed = seedWorkspace(region);
  return { ...seed, settings: defaultSettingsForRegion(region), widgets: defaultWidgets(), demo: true, persistent: false };
}
