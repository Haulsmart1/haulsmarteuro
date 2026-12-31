import Head from "next/head";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "../lib/supabaseClient";
import { nativeFetchHeaders } from "../lib/native/shell.js";

export default function DeleteAccountPage() {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return undefined;
    client.auth.getSession().then(({ data }) => {
      setToken(data?.session?.access_token || "");
      setEmail(data?.session?.user?.email || "");
    });
    return undefined;
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (confirm.trim().toUpperCase() !== "DELETE") {
      setError("Type DELETE to confirm.");
      return;
    }
    if (!token) {
      setError("Sign in before deleting this account.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/account/delete/", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...nativeFetchHeaders(token) },
        body: JSON.stringify({ source: "web" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Account deletion could not be completed.");
      } else {
        const client = getSupabaseClient();
        await client?.auth.signOut();
        setMessage("This account has been deleted. You can close this page.");
        setToken("");
      }
    } catch {
      setError("Account deletion could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 720, margin: "2rem auto", padding: "2rem", background: "#fff", color: "#142238" }}>
      <Head>
        <title>Delete account | HaulSmart</title>
      </Head>
      <h1>Delete your HaulSmart account</h1>
      <p>Account deletion removes sign-in access, workspace data, device tokens and live location history for this user. Payment records required for tax or accounting may be retained.</p>
      <p>You can also delete the account from HaulSmart app settings after signing in.</p>
      {!token && <p><Link href="/login?next=/delete-account">Sign in</Link> to delete the account linked to your email.</p>}
      {token && <p>Signed in as {email || "your account"}.</p>}
      <form onSubmit={submit}>
        <label>
          Type DELETE to confirm
          <input value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="off" />
        </label>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <button type="submit" disabled={busy || !token}>{busy ? "Deleting…" : "Delete account"}</button>
      </form>
      <p><Link href="/privacy">Privacy policy</Link> · <Link href="/exchange">Freight exchange</Link></p>
    </main>
  );
}
