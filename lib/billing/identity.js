const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export async function resolveBillingUser(req, env = process.env, fetcher = fetch) {
  if (req?.billingUser?.id) {
    return { id: String(req.billingUser.id), email: req.billingUser.email || "" };
  }
  const header = req?.headers?.authorization || req?.headers?.Authorization;
  if (typeof header !== "string" || !/^Bearer [A-Za-z0-9._~-]+$/.test(header)) return null;
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    const response = await fetcher(`${url}/auth/v1/user`, {
      headers: { apikey: key, Authorization: header },
      signal: AbortSignal.timeout(5000),
      redirect: "error",
      cache: "no-store",
    });
    if (!response.ok) return null;
    const user = await response.json();
    if (!uuid.test(user?.id || "")) return null;
    return { id: user.id, email: user.email || "" };
  } catch {
    return null;
  }
}

export function requestOrigin(req) {
  const proto = String(req?.headers?.["x-forwarded-proto"] || "https").split(",")[0].trim();
  const host = String(req?.headers?.["x-forwarded-host"] || req?.headers?.host || "www.haulsmart-europe.com").split(",")[0].trim();
  return `${proto}://${host}`;
}
