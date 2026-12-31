import { randomUUID } from "node:crypto";
import { REGION_IDS } from "./pricing.js";

const memory = {
  accounts: new Map(),
  transactions: new Map(),
  subscriptions: new Map(),
  processedEvents: new Set(),
  processedPayments: new Set(),
};

function nowIso() {
  return new Date().toISOString();
}

function emptyAccount(userId, extras = {}) {
  return {
    user_id: userId,
    email: extras.email || "",
    role: extras.role || null,
    country: extras.country || "GB",
    uk_vat: extras.uk_vat !== false,
    onboarding_paid: false,
    vehicle_count: 0,
    subscribed_regions: [],
    carrier_paid_until: null,
    load_credits: 0,
    qualifications: extras.qualifications || {
      operator_licence: false,
      international_operator_licence: false,
      adr_classes: [],
      adr_class_1: false,
      adr_class_7: false,
      van_only: true,
    },
    created_at: nowIso(),
    updated_at: nowIso(),
  };
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function subscriptionKey(userId, region) {
  return `${userId}:${region}`;
}

export function resetBillingMemory() {
  memory.accounts.clear();
  memory.transactions.clear();
  memory.subscriptions.clear();
  memory.processedEvents.clear();
  memory.processedPayments.clear();
}

export function getMemorySnapshot() {
  return {
    accounts: [...memory.accounts.values()].map(clone),
    transactions: [...memory.transactions.values()].map(clone),
    subscriptions: [...memory.subscriptions.values()].map(clone),
  };
}

export async function getOrCreateAccount(userId, extras = {}) {
  if (!userId) return null;
  const existing = memory.accounts.get(userId);
  if (existing) {
    if (extras.email && !existing.email) existing.email = extras.email;
    if (extras.role && !existing.role) existing.role = extras.role;
    if (extras.country) existing.country = extras.country;
    if (typeof extras.uk_vat === "boolean") existing.uk_vat = extras.uk_vat;
    existing.updated_at = nowIso();
    return clone(refreshAccountRegions(existing));
  }
  const created = emptyAccount(userId, extras);
  memory.accounts.set(userId, created);
  return clone(created);
}

export async function getAccount(userId) {
  const existing = memory.accounts.get(userId);
  return existing ? clone(refreshAccountRegions(existing)) : null;
}

export async function updateAccount(userId, patch) {
  const account = memory.accounts.get(userId) || emptyAccount(userId);
  Object.assign(account, patch, { user_id: userId, updated_at: nowIso() });
  memory.accounts.set(userId, account);
  return clone(refreshAccountRegions(account));
}

function refreshAccountRegions(account) {
  const now = Date.now();
  const active = [];
  let latest = account.carrier_paid_until;
  for (const region of REGION_IDS) {
    const row = memory.subscriptions.get(subscriptionKey(account.user_id, region));
    if (row && Date.parse(row.paid_until) > now) {
      active.push(region);
      if (!latest || Date.parse(row.paid_until) > Date.parse(latest)) latest = row.paid_until;
    }
  }
  account.subscribed_regions = active;
  if (active.length) account.carrier_paid_until = latest;
  return account;
}

export async function listRegionSubscriptions(userId) {
  return REGION_IDS.map((region) => {
    const row = memory.subscriptions.get(subscriptionKey(userId, region));
    const paidUntil = row?.paid_until || null;
    return {
      region,
      vehicle_count: row?.vehicle_count || 0,
      paid_until: paidUntil,
      active: Boolean(paidUntil && Date.parse(paidUntil) > Date.now()),
      global_pass: Boolean(row?.global_pass),
    };
  });
}

export async function createPendingTransaction(row) {
  const id = row.id || randomUUID();
  const record = {
    id,
    user_id: row.user_id,
    kind: row.kind,
    status: "pending",
    reference_id: row.reference_id,
    idempotency_key: row.idempotency_key,
    amount_minor: row.amount_minor,
    currency: row.currency || "GBP",
    ex_vat_gbp: row.ex_vat_gbp,
    vat_gbp: row.vat_gbp,
    uk_vat: Boolean(row.uk_vat),
    quote: row.quote || {},
    square_payment_link_id: row.square_payment_link_id || null,
    square_order_id: row.square_order_id || null,
    square_payment_id: null,
    square_event_id: null,
    created_at: nowIso(),
    completed_at: null,
  };
  memory.transactions.set(id, record);
  return clone(record);
}

export async function findTransactionByReference(referenceId) {
  for (const row of memory.transactions.values()) {
    if (row.reference_id === referenceId) return clone(row);
  }
  return null;
}

export async function findTransactionByOrderId(orderId) {
  if (!orderId) return null;
  for (const row of memory.transactions.values()) {
    if (row.square_order_id === orderId) return clone(row);
  }
  return null;
}

export async function findCompletedPayment(paymentId) {
  if (!paymentId) return null;
  for (const row of memory.transactions.values()) {
    if (row.square_payment_id === paymentId && row.status === "completed") return clone(row);
  }
  return null;
}

export async function markEventProcessed(eventId) {
  if (!eventId) return false;
  if (memory.processedEvents.has(eventId)) return false;
  memory.processedEvents.add(eventId);
  return true;
}

export async function hasProcessedEvent(eventId) {
  return Boolean(eventId && memory.processedEvents.has(eventId));
}

export async function hasProcessedPayment(paymentId) {
  return Boolean(paymentId && memory.processedPayments.has(paymentId));
}

function addDays(from, days) {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

export async function applyCompletedPayment({ transaction, payment, eventId }) {
  if (!transaction) return { applied: false, reason: "missing_transaction" };
  if (await hasProcessedPayment(payment.paymentId) || transaction.status === "completed") {
    return { applied: false, reason: "already_processed", account: await getAccount(transaction.user_id) };
  }
  const live = memory.transactions.get(transaction.id);
  if (!live) return { applied: false, reason: "missing_transaction" };
  if (live.status === "completed") {
    return { applied: false, reason: "already_processed", account: await getAccount(live.user_id) };
  }

  const account = memory.accounts.get(live.user_id) || emptyAccount(live.user_id);
  const quote = live.quote || {};
  if (live.kind === "onboarding") {
    account.onboarding_paid = true;
    if (quote.role) account.role = quote.role;
  } else if (live.kind === "carrier_subscription") {
    account.role = "carrier";
    account.vehicle_count = quote.vehicleCount || account.vehicle_count || 1;
    const start = account.carrier_paid_until && Date.parse(account.carrier_paid_until) > Date.now()
      ? new Date(account.carrier_paid_until)
      : new Date();
    const paidUntil = addDays(start, 30).toISOString();
    const regions = Array.isArray(quote.regions) && quote.regions.length ? quote.regions : ["uk-eu"];
    for (const region of regions) {
      const key = subscriptionKey(account.user_id, region);
      const current = memory.subscriptions.get(key);
      const base = current?.paid_until && Date.parse(current.paid_until) > Date.now()
        ? new Date(current.paid_until)
        : new Date();
      memory.subscriptions.set(key, {
        user_id: account.user_id,
        region,
        vehicle_count: account.vehicle_count,
        paid_until: addDays(base, 30).toISOString(),
        global_pass: Boolean(quote.globalPass),
        updated_at: nowIso(),
      });
    }
    account.carrier_paid_until = paidUntil;
  } else if (live.kind === "forwarder_credits") {
    account.role = "forwarder";
    account.load_credits = Number(account.load_credits || 0) + Number(quote.loads || 0);
  }

  account.updated_at = nowIso();
  memory.accounts.set(account.user_id, account);
  live.status = "completed";
  live.square_payment_id = payment.paymentId;
  live.square_event_id = eventId || null;
  live.completed_at = nowIso();
  memory.processedPayments.add(payment.paymentId);
  if (eventId) memory.processedEvents.add(eventId);
  return { applied: true, account: clone(refreshAccountRegions(account)), transaction: clone(live) };
}

export async function deductForwarderLoadCredit(userId) {
  const account = memory.accounts.get(userId);
  if (!account) return { ok: false, load_credits: 0 };
  if (!account.onboarding_paid || Number(account.load_credits) < 1) {
    return { ok: false, load_credits: Number(account.load_credits || 0) };
  }
  account.load_credits = Number(account.load_credits) - 1;
  account.updated_at = nowIso();
  memory.accounts.set(userId, account);
  return { ok: true, load_credits: account.load_credits };
}

export async function seedAccount(userId, patch) {
  await getOrCreateAccount(userId, patch);
  return updateAccount(userId, patch);
}
