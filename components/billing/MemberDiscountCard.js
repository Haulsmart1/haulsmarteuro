import Link from "next/link";
import styles from "@/styles/pages/billing.module.css";

export default function MemberDiscountCard({ compact = false }) {
  return (
    <section className={styles.card}>
      <p className={styles.badge}>HaulSmart Member Discount</p>
      <h2>Debbie Accounts perk for HaulSmart subscribers</h2>
      <p className={styles.muted}>
        HaulSmart subscribers who also use Debbie Accounts receive an exclusive member discount.
        Connect TMS Wizard and Debbie Accounts to keep dispatch, ePOD and invoicing in one ecosystem.
      </p>
      <div className={styles.row}>
        <a className={styles.signIn} href="https://www.debbieaccounts.com" target="_blank" rel="noreferrer">Open Debbie Accounts</a>
        <a className={styles.ghost} href="https://tmswizard.cloud" target="_blank" rel="noreferrer">Open TMS Wizard</a>
        {!compact && <Link href="/exchange/integrations" className={styles.ghost}>Integrations & API</Link>}
      </div>
    </section>
  );
}
