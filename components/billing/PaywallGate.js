import Link from "next/link";
import PricingCalculator from "@/components/billing/PricingCalculator.js";
import NativeInactiveGate from "@/components/billing/NativeInactiveGate.js";
import styles from "@/styles/pages/billing.module.css";

export default function PaywallGate({ billing, token, onNeedSignIn = undefined, nativeShell = false, onSignOut }) {
  if (nativeShell) {
    return <NativeInactiveGate signedIn={Boolean(billing?.authenticated)} onSignOut={onSignOut} />;
  }
  const signedIn = Boolean(billing?.authenticated);
  return (
    <section className={styles.gate} aria-labelledby="paywall-title">
      <p className={styles.badge}>Prepaid access required</p>
      <h1 id="paywall-title">Activate HaulSmart before viewing boards</h1>
      <p className={styles.muted}>
        Everything is paid in advance. Unpaid accounts cannot view live loads, vehicles, or posting forms.
        {!signedIn ? " Sign in, then complete onboarding and the prepaid plan for your role." : " Complete the prepaid checkout below to unlock this workspace."}
      </p>
      {!signedIn && (
        <p className={styles.row}>
          <Link href="/login" className={styles.signIn}>Sign in</Link>
          <Link href="/register" className={styles.signIn}>Create account</Link>
        </p>
      )}
      {billing?.onboarding_paid && billing?.role === "carrier" && (
        <p className={styles.alert}>This region needs an active prepaid vehicle subscription. Renew or add the region below.</p>
      )}
      {billing?.onboarding_paid && billing?.role === "forwarder" && Number(billing.load_credits) < 1 && (
        <p className={styles.alert}>You have 0 load credits. Buy a prepaid pack to view carrier boards and post loads.</p>
      )}
      <PricingCalculator
        token={token}
        billingConfigured={Boolean(billing?.billing_configured)}
        defaultRole={billing?.role || "carrier"}
        onNeedSignIn={onNeedSignIn}
      />
    </section>
  );
}
