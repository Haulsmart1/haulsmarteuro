import { useMemo, useState } from "react";
import {
  COMPANY_ACCOUNTS_EMAIL,
  COMPANY_LEGAL,
  COMPANY_VAT,
  FORWARDER_PACKS,
  REGION_DISPLAY,
  REGION_IDS,
  formatDisplay,
  formatGbp,
  quoteCarrier,
  quoteForwarder,
  quoteOnboarding,
} from "@/lib/billing/pricing.js";
import styles from "@/styles/pages/billing.module.css";
import { isNativeAppClient } from "@/lib/native/shell.js";

async function startCheckout(payload, token) {
  const response = await fetch("/api/billing/checkout/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

export default function PricingCalculator({
  token,
  billingConfigured,
  defaultRole = "carrier",
  compact = false,
  onNeedSignIn,
}) {
  const [role, setRole] = useState(defaultRole);
  const [vehicleCount, setVehicleCount] = useState(1);
  const [regions, setRegions] = useState(["uk-eu"]);
  const [globalPass, setGlobalPass] = useState(false);
  const [pack, setPack] = useState(10);
  const [ukVat, setUkVat] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const onboarding = useMemo(() => quoteOnboarding({ ukVat }), [ukVat]);
  const carrier = useMemo(
    () => quoteCarrier({ vehicleCount, regions, globalPass, ukVat }),
    [vehicleCount, regions, globalPass, ukVat],
  );
  const forwarder = useMemo(() => quoteForwarder({ pack, ukVat }), [pack, ukVat]);

  function toggleRegion(id) {
    setGlobalPass(false);
    setRegions((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      return next.length ? next : ["uk-eu"];
    });
  }

  async function checkout(kind) {
    setError("");
    if (isNativeAppClient()) {
      setError("Checkout is not available in the HaulSmart app.");
      return;
    }
    if (!token) {
      onNeedSignIn?.();
      setError("Sign in before paying. Prepaid access starts after Square confirms payment.");
      return;
    }
    setBusy(kind);
    const payload = {
      kind,
      role,
      ukVat,
      country: ukVat ? "GB" : "IE",
      vehicleCount,
      regions: globalPass ? REGION_IDS : regions,
      globalPass,
      pack,
    };
    const result = await startCheckout(payload, token);
    setBusy("");
    if (!result.ok) {
      setError(result.data.error || "Checkout could not be started.");
      return;
    }
    if (result.data.checkout_url) window.location.assign(result.data.checkout_url);
  }

  return (
    <div className={styles.gate}>
      {!compact && (
        <section className={styles.legal}>
          <strong>{COMPANY_LEGAL}</strong>
          <p className={styles.muted}>UK VAT {COMPANY_VAT} · Accounts {COMPANY_ACCOUNTS_EMAIL}</p>
          <p className={styles.muted}>All board access and posting is prepaid. UK accounts show ex-VAT and +20% VAT-inclusive totals. Regional display equivalents are shown for UK & Europe (GBP/EUR), US (USD), Asia (USD) and Australia (AUD). Square charges in GBP.</p>
        </section>
      )}
      <div className={styles.row} role="group" aria-label="Account type">
        <button type="button" className={styles.ghost} aria-pressed={role === "carrier"} onClick={() => setRole("carrier")}>Carrier</button>
        <button type="button" className={styles.ghost} aria-pressed={role === "forwarder"} onClick={() => setRole("forwarder")}>Forwarder / shipper</button>
        <label className={styles.check}>
          <input type="checkbox" checked={ukVat} onChange={(event) => setUkVat(event.target.checked)} />
          UK account · add 20% VAT
        </label>
      </div>
      {error && <p className={styles.alert} role="alert">{error}</p>}
      {!billingConfigured && <p className={styles.alert}>Square checkout is not configured on this deployment. Pricing is shown, but payment cannot start until Square environment variables are set.</p>}
      <div className={styles.grid}>
        <article className={styles.card}>
          <h2>Onboarding & verification</h2>
          <p className={styles.muted}>One-off fee for carriers and forwarders. Paid in advance before any board access or posting.</p>
          <p className={styles.price}>{formatGbp(onboarding.exVatGbp)} ex VAT</p>
          <p className={styles.vat}>{ukVat ? `${formatGbp(onboarding.incVatGbp)} including 20% UK VAT` : "VAT not applied"}</p>
          <p className={styles.muted}>Display: {formatDisplay(onboarding.display.EUR, "EUR")} · {formatDisplay(onboarding.display.USD, "USD")} · {formatDisplay(onboarding.display.AUD, "AUD")}</p>
          <button className={styles.primary} type="button" disabled={!billingConfigured || busy === "onboarding"} onClick={() => checkout("onboarding")}>
            {busy === "onboarding" ? "Opening Square…" : "Pay onboarding with Square"}
          </button>
        </article>
        {role === "carrier" ? (
          <article className={styles.card}>
            <h2>Carrier vehicles / month</h2>
            <p className={styles.muted}>Driver mobile app included free. Extra regions +50%, or All 4 Regions Global Pass at £49 / vehicle / month.</p>
            <label className={styles.field}>Vehicle count
              <input type="number" min="1" max="500" value={vehicleCount} onChange={(event) => setVehicleCount(Math.max(1, Number(event.target.value) || 1))} />
            </label>
            <p className={styles.muted}>{carrier.tierLabel} · {formatGbp(carrier.tierRateGbp)} / vehicle before region uplift</p>
            <div className={styles.row}>
              {REGION_IDS.map((id) => (
                <label key={id} className={styles.check}>
                  <input type="checkbox" checked={globalPass || regions.includes(id)} disabled={globalPass} onChange={() => toggleRegion(id)} />
                  {REGION_DISPLAY[id].label}
                </label>
              ))}
            </div>
            <label className={styles.check}>
              <input type="checkbox" checked={globalPass} onChange={(event) => setGlobalPass(event.target.checked)} />
              All 4 Regions Global Pass
            </label>
            <p className={styles.price}>{formatGbp(carrier.exVatGbp)} ex VAT / month</p>
            <p className={styles.vat}>{ukVat ? `${formatGbp(carrier.incVatGbp)} including 20% UK VAT` : "VAT not applied"} · {formatGbp(carrier.perVehicleGbp)} / vehicle</p>
            <p className={styles.muted}>Display: {formatDisplay(carrier.display.EUR, "EUR")} · {formatDisplay(carrier.display.USD, "USD")} · {formatDisplay(carrier.display.AUD, "AUD")}</p>
            <button className={styles.primary} type="button" disabled={!billingConfigured || busy === "carrier_subscription"} onClick={() => checkout("carrier_subscription")}>
              {busy === "carrier_subscription" ? "Opening Square…" : "Pay carrier month with Square"}
            </button>
          </article>
        ) : (
          <article className={styles.card}>
            <h2>Forwarder prepaid load credits</h2>
            <p className={styles.muted}>No fixed monthly fee. Unlimited users. Posting a load deducts 1 credit.</p>
            <label className={styles.field}>Load pack
              <select value={pack} onChange={(event) => setPack(Number(event.target.value))}>
                {Object.values(FORWARDER_PACKS).map((item) => (
                  <option key={item.loads} value={item.loads}>{item.label} · {formatGbp(item.gbp)} ({formatGbp(item.perLoadGbp)} / load)</option>
                ))}
              </select>
            </label>
            <p className={styles.price}>{formatGbp(forwarder.exVatGbp)} ex VAT</p>
            <p className={styles.vat}>{ukVat ? `${formatGbp(forwarder.incVatGbp)} including 20% UK VAT` : "VAT not applied"}</p>
            <p className={styles.muted}>Display: {formatDisplay(forwarder.display.EUR, "EUR")} · {formatDisplay(forwarder.display.USD, "USD")} · {formatDisplay(forwarder.display.AUD, "AUD")}</p>
            <button className={styles.primary} type="button" disabled={!billingConfigured || busy === "forwarder_credits"} onClick={() => checkout("forwarder_credits")}>
              {busy === "forwarder_credits" ? "Opening Square…" : "Buy load credits with Square"}
            </button>
          </article>
        )}
      </div>
    </div>
  );
}
