import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "../lib/supabaseClient";
import { getAuthReturnUrl } from "../lib/authReturn";
import { observeLoginSession } from "../lib/loginSession";
import { isNativeAppClient } from "../lib/native/shell.js";
import styles from "../styles/pages/auth.module.css";

function nextPath(router, nativeShell) {
  const next = typeof router.query.next === "string" ? router.query.next : "";
  if (next.startsWith("/") && !next.startsWith("//")) return next;
  return nativeShell ? "/exchange" : "/portal";
}

export default function LoginPage() {
  const router = useRouter();
  const mode = router.pathname === "/register" || router.query.mode === "register" ? "register" : "login";
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [nativeShell, setNativeShell] = useState(false);

  useEffect(() => {
    setNativeShell(isNativeAppClient());
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return undefined;

    return observeLoginSession(supabase.auth, {
      onSignedIn: () => { void router.replace(nextPath(router, isNativeAppClient())); },
      onError: (kind) => setError(kind === "invalid_link"
        ? "That sign-in link is invalid or has expired. Enter your email below to request a new link."
        : "We couldn’t check your sign-in. Please try again."),
    });
  }, [router, router.pathname, router.query.mode, router.query.next]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Account access is not configured for this deployment.");
      setBusy(false);
      return;
    }

    try {
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: getAuthReturnUrl(window.location.origin),
          shouldCreateUser: mode === "register",
          ...(mode === "register" ? { data: { full_name: name.trim() } } : {}),
        },
      });

      if (authError) {
        setError(authError.message);
      } else if (mode === "register") {
        setMessage("Check your email for a secure link or 6-digit code to finish creating your account.");
      } else {
        setMessage("If an account uses that address, a secure sign-in link and code are on their way.");
      }
    } catch {
      setError("We couldn’t send the email link just now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Account access is not configured for this deployment.");
      setBusy(false);
      return;
    }
    const { error: authError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: "email",
    });
    setBusy(false);
    if (authError) setError(authError.message);
  }

  async function passwordSignIn(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Account access is not configured for this deployment.");
      setBusy(false);
      return;
    }
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (authError) setError("Those sign-in details were not accepted.");
  }

  const registering = mode === "register";

  return <>
    <Head>
      <title>{registering ? "Create an account" : "Sign in"} | HaulSmart Europe</title>
      <meta name="description" content="Secure access to your HaulSmart Europe account." />
    </Head>
    <header className={styles.header}>
      <Link href={nativeShell ? "/exchange" : "/"} className={styles.brand} aria-label="HaulSmart Europe home">
        <span className={styles.brandMark} aria-hidden="true">H</span>
        <span>HaulSmart <small>EUROPE</small></span>
      </Link>
      <nav className={styles.nav} aria-label="Main navigation">
        <Link href="/exchange" className={styles.navLink}>Freight exchange</Link>
        <Link href="/login" className={styles.navButton}>Sign in</Link>
        <Link href="/register" className={styles.navButton}>Create account</Link>
      </nav>
    </header>
    <main className={styles.page}>
      <section className={styles.card} aria-labelledby="auth-title">
        <p className={styles.eyebrow}>{registering ? "GET STARTED" : "YOUR TRANSPORT ACCOUNT"}</p>
        <h1 id="auth-title">{registering ? "Create your account" : "Welcome back"}</h1>
        <p className={styles.intro}>
          {registering
            ? "Enter your work email and we’ll send a secure link and code to finish setting up your account."
            : "Enter the email address linked to your account. We’ll send a secure sign-in link and a code you can type in the app."}
        </p>
        <div className={styles.tabs} aria-label="Account access">
          <Link href="/login" aria-current={!registering ? "page" : undefined} className={!registering ? styles.activeTab : ""}>Sign in</Link>
          <Link href="/register" aria-current={registering ? "page" : undefined} className={registering ? styles.activeTab : ""}>Create account</Link>
        </div>
        <form className={styles.form} onSubmit={submit}>
          {registering && (
            <label className={styles.field}>
              <span>Your name</span>
              <input type="text" autoComplete="name" required maxLength={100} value={name} onChange={event => setName(event.target.value)} />
            </label>
          )}
          <label className={styles.field}>
            <span>Email address</span>
            <input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          {message && <p className={styles.notice} role="status">{message}</p>}
          <button className={styles.primaryButton} type="submit" disabled={busy}>
            {busy ? "Sending…" : registering ? "Email me a sign-up link" : "Email me a sign-in link"}
          </button>
        </form>
        <form className={styles.form} onSubmit={verifyCode} style={{ marginTop: 18 }}>
          <label className={styles.field}>
            <span>Email code</span>
            <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={event => setCode(event.target.value)} />
          </label>
          <button className={styles.primaryButton} type="submit" disabled={busy || !email || !code}>
            Sign in with email code
          </button>
        </form>
        <form className={styles.form} onSubmit={passwordSignIn} style={{ marginTop: 18 }}>
          <label className={styles.field}>
            <span>Review or password sign-in</span>
            <input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} />
          </label>
          <button className={styles.primaryButton} type="submit" disabled={busy || !email || !password}>
            Sign in with password
          </button>
        </form>
        <p className={styles.helper}>The email link works once. In the installed app, type the email code if the link opens in a browser. Designated review accounts use the password form.</p>
        <p className={styles.helper}><Link href="/privacy">Privacy</Link> · <Link href="/terms">User terms</Link> · <Link href="/delete-account">Delete account</Link></p>
        {!nativeShell && <Link className={styles.backLink} href="/">Back to HaulSmart Europe</Link>}
      </section>
    </main>
    <footer className={styles.footer}>
      <Link href={nativeShell ? "/exchange" : "/"} className={styles.footerBrand}>HaulSmart Europe</Link>
      <div className={styles.footerLinks}>
        <Link href="/login">Sign in</Link>
        <Link href="/register">Create account</Link>
      </div>
      <span>UK &amp; European transport</span>
    </footer>
  </>;
}
