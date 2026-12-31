import Link from "next/link";
import { NATIVE_INACTIVE_MESSAGE } from "@/lib/native/shell.js";
import styles from "@/styles/pages/billing.module.css";

export default function NativeInactiveGate({ signedIn, onSignOut }) {
  return (
    <section className={styles.gate} aria-labelledby="inactive-title">
      <h1 id="inactive-title">{NATIVE_INACTIVE_MESSAGE}</h1>
      <p className={styles.muted}>
        Boards and posting stay closed until this account is active. You can sign out or delete the account from this screen.
      </p>
      <div className={styles.row}>
        {!signedIn && <Link href="/login?next=/exchange" className={styles.signIn}>Sign in</Link>}
        {signedIn && (
          <button className={styles.ghost} type="button" onClick={onSignOut}>Sign out</button>
        )}
        <Link href="/delete-account" className={styles.ghost}>Delete account</Link>
      </div>
    </section>
  );
}
