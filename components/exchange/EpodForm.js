import { useState } from "react";
import styles from "@/styles/pages/exchange.module.css";
import DocumentCapture from "@/components/exchange/DocumentCapture.js";
import SignaturePad from "@/components/exchange/SignaturePad.js";
import { readCurrentPosition } from "@/lib/native/device.js";
import { completeEpod, normalizeEpodLocation } from "@/lib/ops/epod.js";
import { buildInvoiceDraft } from "@/lib/ops/invoices.js";

async function readLocation() {
  try {
    return normalizeEpodLocation(await readCurrentPosition({ timeoutMs: 8000 }));
  } catch {
    return normalizeEpodLocation(null);
  }
}

export default function EpodForm({ job, load, state, setState, setNotice, setNoticeTone }) {
  const [recipientName, setRecipientName] = useState("");
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [photos, setPhotos] = useState([]);
  const [notes, setNotes] = useState("");
  const [discrepancy, setDiscrepancy] = useState(false);
  const [discrepancyNote, setDiscrepancyNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const location = await readLocation();
      const result = completeEpod(job, {
        orderId: job.orderId || job.id,
        loadId: job.loadId,
        recipientName,
        signatureDataUrl,
        photos,
        notes,
        discrepancy,
        discrepancyNote,
        location,
        capturedAt: new Date().toISOString(),
      });
      if (!result.ok) {
        setNoticeTone("alert");
        setNotice(result.errors.join(" "));
        return;
      }
      const invoice = buildInvoiceDraft({
        order: { ...job, ...result.job, rateInclusions: job.rateInclusions },
        load: load || {},
        epod: result.epod,
        region: state.region,
      });
      const next = {
        ...state,
        epods: [result.epod, ...(state.epods || [])],
        invoices: [invoice, ...(state.invoices || [])],
        orders: (state.orders || []).map((row) => (row.id === (job.orderId || job.id) || row.loadId === job.loadId ? { ...row, ...result.job, status: "delivered", invoiceId: invoice.id } : row)),
        assignments: (state.assignments || []).map((row) => (row.id === job.id || row.orderId === job.orderId || row.loadId === job.loadId ? { ...row, status: "pod_completed" } : row)),
        transports: (state.transports || []).map((row) => (row.id === job.transportId || row.loadId === job.loadId ? { ...row, status: "pod_completed", nextOp: "Complete" } : row)),
      };
      setState(next);
      try {
        await fetch("/api/ops/epod-complete/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...result.epod, status: job.status }),
        });
      } catch {
        // Local demo state already holds the ePOD if the API is unavailable.
      }
      setNoticeTone("ok");
      setNotice(`ePOD completed for ${result.epod.recipientName}. Invoice ${invoice.id} is ready.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h2>Complete ePOD</h2>
      <label className={styles.field}>Recipient name<input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} required /></label>
      <p className={styles.muted}>Sign with a finger, stylus or mouse.</p>
      <SignaturePad onChange={setSignatureDataUrl} />
      <DocumentCapture
        label="Add delivery photo"
        onCapture={(photo) => setPhotos((rows) => [...rows, photo])}
      />
      {photos.map((photo) => <p key={photo.filename} className={styles.muted}>{photo.filename}</p>)}
      <label className={styles.field}>Delivery notes<textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      <label className={styles.check}><input type="checkbox" checked={discrepancy} onChange={(e) => setDiscrepancy(e.target.checked)} /> Flag a delivery discrepancy</label>
      {discrepancy && <label className={styles.field}>Discrepancy details<textarea rows={2} value={discrepancyNote} onChange={(e) => setDiscrepancyNote(e.target.value)} /></label>}
      <button className={styles.primary} type="submit" disabled={busy}>{busy ? "Saving ePOD…" : "POD job off"}</button>
    </form>
  );
}
