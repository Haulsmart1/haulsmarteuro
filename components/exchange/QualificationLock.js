import styles from "@/styles/pages/exchange.module.css";

export default function QualificationLock({ result }) {
  if (!result || result.ok) return null;
  return (
    <div className={styles.lockBadge} role="status">
      <strong>Locked · qualification required</strong>
      {result.reasons.map((reason) => (
        <p key={reason.code}>{reason.message}</p>
      ))}
    </div>
  );
}
