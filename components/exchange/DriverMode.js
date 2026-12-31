import { useState } from "react";
import styles from "@/styles/pages/exchange.module.css";
import DocumentCapture from "@/components/exchange/DocumentCapture.js";
import EpodCertificate from "@/components/exchange/EpodCertificate.js";
import EpodForm from "@/components/exchange/EpodForm.js";
import { DRIVER_MILESTONE_LABELS, milestoneLabel, nextMilestone, transitionMilestone, trackingCopyForMilestone } from "@/lib/exchange/milestones.js";
import { parseComplianceDocument } from "@/lib/exchange/compliance.js";
import { readCurrentPosition } from "@/lib/native/device.js";
import { nativeFetchHeaders } from "@/lib/native/shell.js";
import { getSupabaseClient } from "@/lib/supabaseClient.js";

async function postJson(path, body) {
  try {
    const client = getSupabaseClient();
    const session = client ? await client.auth.getSession() : null;
    const token = session?.data?.session?.access_token || "";
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...nativeFetchHeaders(token) },
      body: JSON.stringify(body),
    });
    return await response.json();
  } catch {
    return null;
  }
}

function assignmentOf(state) {
  return (state.assignments && state.assignments[0]) || null;
}

function patchAssignment(state, assignment, extra = {}) {
  const copy = trackingCopyForMilestone(assignment.status);
  return {
    ...state,
    assignments: (state.assignments || []).map((row) => (row.id === assignment.id ? assignment : row)),
    transports: (state.transports || []).map((row) =>
      row.id === assignment.transportId
        ? { ...row, status: assignment.status, nextOp: copy.nextOp, eta: assignment.eta || row.eta, ...extra }
        : row,
    ),
    orders: (state.orders || []).map((row) =>
      row.id === assignment.orderId
        ? { ...row, status: copy.orderStatus, milestones: [...new Set([...(row.milestones || []), assignment.status])] }
        : row,
    ),
  };
}

export function DriverLoads({ state, cfg }) {
  const rows = state.assignments || [];
  return (
    <section>
      <h1>Assigned loads · {cfg.label}</h1>
      {rows.map((row) => (
        <article key={row.id} className={styles.card}>
          <h2>{row.loadId}</h2>
          <p>{row.vehicleReg} · {row.driver}</p>
          <p className={styles.muted}>Status {milestoneLabel(row.status)} · ETA {row.eta}</p>
          <ol className={styles.stops}>
            {(row.stops || []).map((stop) => (
              <li key={`${row.id}-${stop.type}`}>
                <strong>{stop.type === "loading" ? "Load" : "Unload"}</strong> {stop.country} {stop.postcode} · {stop.city}
                <div className={styles.muted}>{stop.window}</div>
              </li>
            ))}
          </ol>
        </article>
      ))}
      {!rows.length && <p>No assigned loads in this region yet.</p>}
    </section>
  );
}

export function DriverStatus({ state, setState, setNotice, setNoticeTone }) {
  const assignment = assignmentOf(state);
  if (!assignment) return <p>No assigned transport.</p>;
  const upcoming = nextMilestone(assignment.status);
  const load = (state.loads || []).find((row) => row.id === assignment.loadId);
  const order = (state.orders || []).find((row) => row.id === assignment.orderId) || assignment;
  const epod = (state.epods || []).find((row) => row.orderId === assignment.orderId || row.loadId === assignment.loadId);
  return (
    <section>
      <div className={styles.card}>
        <h1>Transport status</h1>
        <p>{assignment.loadId} · {assignment.vehicleReg} · {assignment.driver}</p>
        <p className={styles.ok}>Current: {milestoneLabel(assignment.status)}</p>
        <div className={styles.milestoneList}>
          {Object.entries(DRIVER_MILESTONE_LABELS).map(([id, label]) => (
            <span key={id} className={styles.chip} aria-pressed={assignment.status === id}>{label}</span>
          ))}
        </div>
        {upcoming && upcoming !== "pod_completed" && (
          <button
            className={styles.primary}
            type="button"
            onClick={async () => {
              const result = transitionMilestone(assignment.status);
              if (!result.ok) {
                setNoticeTone("alert");
                setNotice(result.error);
                return;
              }
              const next = { ...assignment, status: result.to };
              setState(patchAssignment(state, next));
              await postJson("/api/exchange/driver-ping/", {
                transportId: assignment.transportId,
                orderId: assignment.orderId,
                loadId: assignment.loadId,
                driver: assignment.driver,
                region: assignment.region,
                lat: state.transports.find((t) => t.id === assignment.transportId)?.lat || 0,
                lon: state.transports.find((t) => t.id === assignment.transportId)?.lon || 0,
                status: result.to,
                eta: assignment.eta,
              });
              setNoticeTone("ok");
              setNotice(`Status updated to ${result.label}.`);
            }}
          >
            {`Mark ${DRIVER_MILESTONE_LABELS[upcoming]}`}
          </button>
        )}
        {upcoming === "pod_completed" && <p className={styles.muted}>Arrived at delivery. Complete the ePOD to close this job.</p>}
        {!upcoming && <p className={styles.ok}>POD completed.</p>}
      </div>
      {upcoming === "pod_completed" && (
        <EpodForm job={{ ...assignment, ...order, status: assignment.status }} load={load} state={state} setState={setState} setNotice={setNotice} setNoticeTone={setNoticeTone} />
      )}
      {epod && <EpodCertificate epod={epod} job={assignment} />}
    </section>
  );
}

export function DriverGps({ state, setState, cfg, setNotice, setNoticeTone }) {
  const assignment = assignmentOf(state);
  const transport = state.transports.find((row) => row.id === assignment?.transportId) || state.transports[0];
  const [busy, setBusy] = useState(false);
  if (!assignment) return <p>No assigned transport.</p>;
  return (
    <section className={styles.card}>
      <h1>Live GPS · {cfg.label}</h1>
      <p>Last fix {transport?.lat}, {transport?.lon}</p>
      <p className={styles.muted}>ETA {assignment.eta} · {milestoneLabel(assignment.status)}</p>
      <button
        className={styles.primary}
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const position = await readCurrentPosition();
            const eta = assignment.eta;
            const remote = await postJson("/api/exchange/driver-ping/", {
              transportId: assignment.transportId,
              orderId: assignment.orderId,
              loadId: assignment.loadId,
              driver: assignment.driver,
              region: cfg.id,
              lat: position.lat,
              lon: position.lon,
              accuracy: position.accuracy,
              heading: position.heading,
              speed: position.speed,
              status: assignment.status,
              eta,
              recordedAt: position.recordedAt,
            });
            if (remote?.errors) {
              setNoticeTone("alert");
              setNotice(remote.errors.join(" "));
              return;
            }
            setState(patchAssignment(state, assignment, { lat: position.lat, lon: position.lon, lastPingAt: position.recordedAt }));
            setNoticeTone("ok");
            setNotice(`Location ping sent (${position.source}).`);
          } catch (err) {
            setNoticeTone("alert");
            setNotice(err?.message || "Could not read GPS.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Reading GPS…" : "Send live location ping"}
      </button>
    </section>
  );
}

export function DriverDocs({ state, setState, cfg, setNotice, setNoticeTone }) {
  const assignment = assignmentOf(state);
  const [caption, setCaption] = useState(
    cfg.id === "us" ? "Signed BOL POD proof of delivery" : cfg.id === "au" ? "Signed consignment note POD" : "Signed CMR POD proof of delivery",
  );
  const load = (state.loads || []).find((row) => row.id === assignment?.loadId);
  const order = (state.orders || []).find((row) => row.id === assignment?.orderId) || assignment;
  const epod = (state.epods || []).find((row) => row.orderId === assignment?.orderId || row.loadId === assignment?.loadId);
  return (
    <section>
      <div className={styles.card}>
        <h1>CMR / POD capture</h1>
        <p className={styles.muted}>Snap insurance, licence, {cfg.dgScheme} certificates and signed delivery notes.</p>
        <label className={styles.field}>Document text / caption<textarea rows={3} value={caption} onChange={(e) => setCaption(e.target.value)} /></label>
        <DocumentCapture
          label="Scan CMR / POD"
          onCapture={async (photo) => {
            const parsed = parseComplianceDocument(`${caption}\n${photo.filename}`, photo.filename, cfg.id);
            const docs = [{ ...parsed, filename: photo.filename, capturedAt: new Date().toISOString(), source: photo.source }, ...(state.documents || [])];
            const orders = (state.orders || []).map((orderRow) =>
              orderRow.id === assignment?.orderId
                ? { ...orderRow, documents: [...(orderRow.documents || []).filter((d) => d !== "POD pending"), "POD captured"] }
                : orderRow,
            );
            setState({ ...state, documents: docs, orders });
            setNoticeTone("ok");
            setNotice(`${photo.filename} attached for ${cfg.docs[0] || "POD"}.`);
          }}
        />
        {(state.documents || []).slice(0, 4).map((doc, i) => (
          <p key={`${doc.filename || doc.kind}-${i}`} className={styles.muted}>{doc.kind} · {doc.filename || "pasted"} · {doc.guidedFix}</p>
        ))}
      </div>
      {assignment && assignment.status === "arrived_delivery" && (
        <EpodForm job={{ ...assignment, ...order, status: assignment.status }} load={load} state={state} setState={setState} setNotice={setNotice} setNoticeTone={setNoticeTone} />
      )}
      {epod && <EpodCertificate epod={epod} job={assignment} />}
    </section>
  );
}
