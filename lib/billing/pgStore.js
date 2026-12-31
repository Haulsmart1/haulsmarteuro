import { randomUUID } from "node:crypto";
import { REGION_IDS } from "./pricing.js";
import { query, withClient } from "../db.js";

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function asIso(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function mapAccount(row) {
  if (!row) return null;
  return {
    user_id: row.user_id,
    email: row.email || "",
    role: row.role || null,
    country: row.country || "GB",
    uk_vat: row.uk_vat !== false,
    onboarding_paid: Boolean(row.onboarding_paid),
    vehicle_count: Number(row.vehicle_count || 0),
    subscribed_regions: Array.isArray(row.subscribed_regions) ? row.subscribed_regions : [],
    carrier_paid_until: asIso(row.carrier_paid_until),
    load_credits: Number(row.load_credits || 0),
    qualifications: row.qualifications || {
      operator_licence: false,
      international_operator_licence: false,
      adr_classes: [],
      adr_class_1: false,
      adr_class_7: false,
      van_only: true,
    },
    created_at: asIso(row.created_at),
    updated_at: asIso(row.updated_at),
  };
}

async function refreshAccountRegions(account) {
  const subs = await listRegionSubscriptions(account.user_id);
  const active = subs.filter((row) => row.active).map((row) => row.region);
  const latest = subs
    .filter((row) => row.active && row.paid_until)
    .map((row) => row.paid_until)
    .sort()
    .at(-1) || account.carrier_paid_until;
  account.subscribed_regions = active;
  if (active.length) account.carrier_paid_until = latest;
  await query(
    `UPDATE billing_accounts
        SET subscribed_regions = $2, carrier_paid_until = $3, updated_at = now()
      WHERE user_id = $1`,
    [account.user_id, active, account.carrier_paid_until],
  );
  return account;
}

export async function getOrCreateAccount(userId, extras = {}) {
  if (!userId) return null;
  const existing = await getAccount(userId);
  if (existing) {
    const patch = {};
    if (extras.email && !existing.email) patch.email = extras.email;
    if (extras.role && !existing.role) patch.role = extras.role;
    if (extras.country) patch.country = extras.country;
    if (typeof extras.uk_vat === "boolean") patch.uk_vat = extras.uk_vat;
    if (Object.keys(patch).length) return updateAccount(userId, patch);
    return existing;
  }
  await query(
    `INSERT INTO billing_accounts (user_id, email, role, country, uk_vat, qualifications)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     ON CONFLICT (user_id) DO NOTHING`,
    [
      userId,
      extras.email || "",
      extras.role || null,
      extras.country || "GB",
      extras.uk_vat !== false,
      JSON.stringify(extras.qualifications || {
        operator_licence: false,
        international_operator_licence: false,
        adr_classes: [],
        adr_class_1: false,
        adr_class_7: false,
        van_only: true,
      }),
    ],
  );
  return getAccount(userId);
}

export async function getAccount(userId) {
  const result = await query(`SELECT * FROM billing_accounts WHERE user_id = $1`, [userId]);
  const account = mapAccount(result.rows[0]);
  return account ? refreshAccountRegions(account) : null;
}

export async function updateAccount(userId, patch) {
  await getOrCreateAccount(userId);
  const current = await getAccount(userId);
  const next = { ...current, ...patch, user_id: userId };
  await query(
    `UPDATE billing_accounts SET
        email = $2, role = $3, country = $4, uk_vat = $5, onboarding_paid = $6,
        vehicle_count = $7, subscribed_regions = $8, carrier_paid_until = $9,
        load_credits = $10, qualifications = $11::jsonb, updated_at = now()
      WHERE user_id = $1`,
    [
      userId,
      next.email || "",
      next.role || null,
      next.country || "GB",
      next.uk_vat !== false,
      Boolean(next.onboarding_paid),
      Number(next.vehicle_count || 0),
      next.subscribed_regions || [],
      next.carrier_paid_until,
      Number(next.load_credits || 0),
      JSON.stringify(next.qualifications || {}),
    ],
  );
  return getAccount(userId);
}

export async function listRegionSubscriptions(userId) {
  const result = await query(`SELECT * FROM region_subscriptions WHERE user_id = $1`, [userId]);
  const byRegion = new Map(result.rows.map((row) => [row.region, row]));
  return REGION_IDS.map((region) => {
    const row = byRegion.get(region);
    const paidUntil = asIso(row?.paid_until);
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
  await query(
    `INSERT INTO billing_transactions (
        id, user_id, kind, status, reference_id, idempotency_key, amount_minor, currency,
        ex_vat_gbp, vat_gbp, uk_vat, quote, square_payment_link_id, square_order_id
      ) VALUES ($1,$2,$3,'pending',$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13)`,
    [
      id, row.user_id, row.kind, row.reference_id, row.idempotency_key, row.amount_minor,
      row.currency || "GBP", row.ex_vat_gbp, row.vat_gbp, Boolean(row.uk_vat),
      JSON.stringify(row.quote || {}), row.square_payment_link_id || null, row.square_order_id || null,
    ],
  );
  return findTransactionByReference(row.reference_id);
}

function mapTx(row) {
  if (!row) return null;
  return {
    ...row,
    quote: row.quote || {},
    created_at: asIso(row.created_at),
    completed_at: asIso(row.completed_at),
  };
}

export async function findTransactionByReference(referenceId) {
  const result = await query(`SELECT * FROM billing_transactions WHERE reference_id = $1`, [referenceId]);
  return mapTx(result.rows[0]);
}

export async function findTransactionByOrderId(orderId) {
  if (!orderId) return null;
  const result = await query(`SELECT * FROM billing_transactions WHERE square_order_id = $1`, [orderId]);
  return mapTx(result.rows[0]);
}

export async function findCompletedPayment(paymentId) {
  if (!paymentId) return null;
  const result = await query(
    `SELECT * FROM billing_transactions WHERE square_payment_id = $1 AND status = 'completed'`,
    [paymentId],
  );
  return mapTx(result.rows[0]);
}

export async function markEventProcessed(eventId) {
  if (!eventId) return false;
  const result = await query(
    `INSERT INTO billing_processed_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id`,
    [eventId],
  );
  return result.rowCount > 0;
}

export async function hasProcessedEvent(eventId) {
  if (!eventId) return false;
  const result = await query(`SELECT 1 FROM billing_processed_events WHERE event_id = $1`, [eventId]);
  return result.rowCount > 0;
}

export async function hasProcessedPayment(paymentId) {
  if (!paymentId) return false;
  const result = await query(
    `SELECT 1 FROM billing_transactions WHERE square_payment_id = $1 AND status = 'completed'`,
    [paymentId],
  );
  return result.rowCount > 0;
}

function addDays(from, days) {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

export async function applyCompletedPayment({ transaction, payment, eventId }) {
  if (!transaction) return { applied: false, reason: "missing_transaction" };
  return withClient(async (client) => {
    await client.query("BEGIN");
    try {
      const liveResult = await client.query(`SELECT * FROM billing_transactions WHERE id = $1 FOR UPDATE`, [transaction.id]);
      const live = liveResult.rows[0];
      if (!live) {
        await client.query("ROLLBACK");
        return { applied: false, reason: "missing_transaction" };
      }
      if (live.status === "completed" || (payment.paymentId && await hasProcessedPayment(payment.paymentId))) {
        await client.query("ROLLBACK");
        return { applied: false, reason: "already_processed", account: await getAccount(live.user_id) };
      }
      const accountResult = await client.query(`SELECT * FROM billing_accounts WHERE user_id = $1 FOR UPDATE`, [live.user_id]);
      const account = mapAccount(accountResult.rows[0]) || {
        user_id: live.user_id, email: "", role: null, country: "GB", uk_vat: true,
        onboarding_paid: false, vehicle_count: 0, subscribed_regions: [], carrier_paid_until: null, load_credits: 0,
      };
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
        account.carrier_paid_until = addDays(start, 30).toISOString();
        const regions = Array.isArray(quote.regions) && quote.regions.length ? quote.regions : ["uk-eu"];
        for (const region of regions) {
          await client.query(
            `INSERT INTO region_subscriptions (user_id, region, vehicle_count, paid_until, global_pass, updated_at)
             VALUES ($1,$2,$3,$4,$5, now())
             ON CONFLICT (user_id, region) DO UPDATE SET
               vehicle_count = EXCLUDED.vehicle_count,
               paid_until = EXCLUDED.paid_until,
               global_pass = EXCLUDED.global_pass,
               updated_at = now()`,
            [
              account.user_id,
              region,
              account.vehicle_count,
              addDays(
                new Date(),
                30,
              ).toISOString(),
              Boolean(quote.globalPass),
            ],
          );
        }
      } else if (live.kind === "forwarder_credits") {
        account.role = "forwarder";
        account.load_credits = Number(account.load_credits || 0) + Number(quote.loads || 0);
      }
      await client.query(
        `INSERT INTO billing_accounts (user_id, email, role, country, uk_vat, onboarding_paid, vehicle_count, subscribed_regions, carrier_paid_until, load_credits)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (user_id) DO UPDATE SET
           role = EXCLUDED.role, onboarding_paid = EXCLUDED.onboarding_paid, vehicle_count = EXCLUDED.vehicle_count,
           carrier_paid_until = EXCLUDED.carrier_paid_until, load_credits = EXCLUDED.load_credits, updated_at = now()`,
        [
          account.user_id, account.email || "", account.role, account.country || "GB", account.uk_vat !== false,
          Boolean(account.onboarding_paid), Number(account.vehicle_count || 0), account.subscribed_regions || [],
          account.carrier_paid_until, Number(account.load_credits || 0),
        ],
      );
      await client.query(
        `UPDATE billing_transactions
            SET status = 'completed', square_payment_id = $2, square_event_id = $3, completed_at = now()
          WHERE id = $1`,
        [live.id, payment.paymentId, eventId || null],
      );
      if (eventId) {
        await client.query(`INSERT INTO billing_processed_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING`, [eventId]);
      }
      await client.query("COMMIT");
      return { applied: true, account: await getAccount(live.user_id), transaction: await findTransactionByReference(live.reference_id) };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}

export async function deductForwarderLoadCredit(userId) {
  try {
    const result = await query(`SELECT hs_deduct_forwarder_load_credit($1) AS remaining`, [userId]);
    return { ok: true, load_credits: Number(result.rows[0]?.remaining || 0) };
  } catch {
    const account = await getAccount(userId);
    return { ok: false, load_credits: Number(account?.load_credits || 0) };
  }
}

export async function seedAccount(userId, patch) {
  await getOrCreateAccount(userId, patch);
  return updateAccount(userId, patch);
}

export async function deleteAccountData(userId) {
  await withClient(async (client) => {
    await client.query("BEGIN");
    try {
      await client.query(`DELETE FROM billing_transactions WHERE user_id = $1`, [userId]);
      await client.query(`DELETE FROM region_subscriptions WHERE user_id = $1`, [userId]);
      await client.query(`DELETE FROM billing_accounts WHERE user_id = $1`, [userId]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  });
}

export function resetBillingMemory() {}
export function getMemorySnapshot() {
  return { accounts: [], transactions: [], subscriptions: [] };
}

export { clone };
