import styles from "@/styles/pages/exchange.module.css";
import { epodCertificate } from "@/lib/ops/epod.js";

export default function EpodCertificate({ epod, job }) {
  if (!epod) return null;
  const certificate = epodCertificate(epod, job);
  return (
    <article className={styles.card} id={`epod-${epod.id}`}>
      <h2>{certificate.title}</h2>
      <p>Certificate {certificate.certificateId}</p>
      <p>Job {certificate.jobReference} · Order {certificate.orderId}</p>
      <p>Recipient: {certificate.recipientName}</p>
      <p>Captured {certificate.capturedAt} UTC</p>
      <p>
        GPS: {certificate.location?.available
          ? `${certificate.location.lat}, ${certificate.location.lon}`
          : "Unavailable (stored without coordinates)"}
      </p>
      {certificate.notes && <p>Notes: {certificate.notes}</p>}
      {certificate.discrepancy && <p className={styles.alert}>Discrepancy flagged{certificate.discrepancyNote ? `: ${certificate.discrepancyNote}` : ""}</p>}
      {epod.signatureDataUrl && <img className={styles.preview} src={epod.signatureDataUrl} alt="Recipient signature" />}
      <div className={styles.row}>
        {(epod.photos || []).map((photo) => (
          <img key={photo.filename} className={styles.preview} src={photo.dataUrl} alt={photo.filename} />
        ))}
      </div>
      <button className={styles.ghost} type="button" onClick={() => window.print()}>Print ePOD certificate</button>
    </article>
  );
}
