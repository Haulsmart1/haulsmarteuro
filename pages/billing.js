import Head from "next/head";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "../lib/supabaseClient";
import PricingCalculator from "@/components/billing/PricingCalculator.js";
import FuelSurchargeTracker from "@/components/exchange/FuelSurchargeTracker.js";
import MemberDiscountCard from "@/components/billing/MemberDiscountCard.js";
import { getRegion } from "@/lib/exchange/regions.js";
import { COMPANY_ACCOUNTS_EMAIL, COMPANY_LEGAL, COMPANY_VAT, REGION_DISPLAY } from "@/lib/billing/pricing.js";
import styles from "@/styles/pages/billing.module.css";

async function loadStatus(token) {
  const response = await fetch("/api/billing/status/", {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: "no-store",
  });
  return response.json();
}

export default function BillingPage() {
  const [token, setToken] = useState("");
  const [billing, setBilling] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const client = getSupabaseClient();
        const session = client ? await client.auth.getSession() : null;
        const nextToken = session?.data?.session?.access_token || "";
        const status = await loadStatus(nextToken);
        if (!active) return;
        setToken(nextToken);
        setBilling(status);
      } catch {
        if (active) setError("Billing status could not be loaded.");
      }
    }
    refresh();
    return () => { active = false; };
  }, []);

  const paid = Boolean(billing?.onboarding_paid);

  return (
    <div className={styles.page}>
      <Head>
        <title>Prepaid billing | HaulSmart</title>
        <meta name="description" content="Prepaid Square billing for HaulSmart carriers and forwarders. Onboarding, vehicle subscriptions and load credits." />
      </Head>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>HAUL<span>SMART</span></Link>
        <nav className={styles.nav} aria-label="Billing navigation">
          <Link href="/exchange">Freight exchange</Link>
          <Link href="/login" className={styles.signIn}>Sign in</Link>
        </nav>
      </header>
      <main className={styles.main}>
        <section className={styles.hero}>
          <h1>Prepaid billing</h1>
          <p className={styles.muted}>{COMPANY_LEGAL} · UK VAT {COMPANY_VAT} · {COMPANY_ACCOUNTS_EMAIL}</p>
        </section>
        {error && <p className={styles.alert} role="alert">{error}</p>}
        {paid && (
          <section className={styles.card}>
            <h2>Active prepaid account</h2>
            <p>Role: {billing.role || "Not set"}</p>
            <p>Onboarding: paid</p>
            {billing.role !== "forwarder" && <p>Vehicles: {billing.vehicle_count || 0}</p>}
            {billing.role !== "forwarder" && <p>Renewal / paid until: {billing.carrier_paid_until ? new Date(billing.carrier_paid_until).toLocaleString("en-GB") : "No active carrier month"}</p>}
            {billing.role !== "forwarder" && <p>Active regions: {(billing.subscribed_regions || []).map((id) => REGION_DISPLAY[id]?.label || id).join(", ") || "None"}</p>}
            <p>Remaining load credits: {billing.load_credits || 0}</p>
            <div className={styles.row}>
              <Link href="/exchange" className={styles.signIn}>Open exchange</Link>
            </div>
          </section>
        )}
        {!billing && !error && <p role="status">Checking prepaid status…</p>}
        <div className={styles.fuelPreview}>
          <FuelSurchargeTracker cfg={getRegion("uk-eu")} compact />
        </div>
        <MemberDiscountCard />
        <PricingCalculator
          token={token}
          billingConfigured={Boolean(billing?.billing_configured)}
          defaultRole={billing?.role || "carrier"}
        />
      </main>
    </div>
  );
}
