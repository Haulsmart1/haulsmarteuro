import { resolveBillingUser } from "../billing/identity.js";
import { deleteBillingAccount } from "../billing/store.js";
import { deleteUserExchangeData } from "../exchange/repository.js";
import { isPersistentStore, query } from "../db.js";

export async function deleteHaulSmartAccount(req, env = process.env, fetcher = fetch) {
  const user = await resolveBillingUser(req, env, fetcher);
  if (!user) return { ok: false, status: 401, error: "Sign in before deleting this account." };

  await deleteUserExchangeData(user.id);
  await deleteBillingAccount(user.id);

  if (isPersistentStore()) {
    await query(
      `INSERT INTO hs_account_deletions (user_id, email, completed_at, source) VALUES ($1,$2, now(), $3)`,
      [user.id, user.email || "", String(req.body?.source || "app")],
    ).catch(() => {});
  }

  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const service = env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && service) {
    const response = await fetcher(`${url}/auth/v1/admin/users/${user.id}`, {
      method: "DELETE",
      headers: { apikey: service, Authorization: `Bearer ${service}` },
    });
    if (!response.ok && response.status !== 404) {
      return { ok: false, status: 502, error: "Account data was removed, but sign-in deletion needs a retry." };
    }
  }

  return { ok: true, status: 200, deleted: true };
}
