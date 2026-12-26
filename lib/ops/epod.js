import { isTerminalMilestone, normalizeMilestone } from "../exchange/milestones.js";

export const EPOD_CODE = "EPOD_INCOMPLETE";

function text(value, max = 280) {
  return String(value || "").trim().slice(0, max);
}

function isDataUrl(value) {
  return /^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(String(value || ""));
}

/**
 * Capture GPS with a graceful unavailable fallback.
 * @param {{ lat?: unknown, lon?: unknown, accuracy?: unknown, source?: string } | null} [position]
 */
export function normalizeEpodLocation(position) {
  const lat = Number(position?.lat);
  const lon = Number(position?.lon);
  if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
    return {
      available: true,
      lat,
      lon,
      accuracy: position?.accuracy == null ? null : Number(position.accuracy),
      source: position?.source || "device",
    };
  }
  return {
    available: false,
    lat: null,
    lon: null,
    accuracy: null,
    source: "unavailable",
    fallback: "Geolocation was unavailable; ePOD stored without coordinates.",
  };
}

/**
 * @param {Record<string, any>} input
 * @param {{ status?: string }} [job]
 */
export function validateEpod(input = {}, job = {}) {
  const errors = [];
  const recipientName = text(input.recipientName || input.recipient, 120);
  if (!recipientName) errors.push("Recipient name is required.");
  const signature = String(input.signatureDataUrl || input.signature || "");
  if (!isDataUrl(signature) && !text(input.signatureRef, 240)) {
    errors.push("A touch or mouse signature is required.");
  }
  const photos = Array.isArray(input.photos) ? input.photos : [];
  const normalizedPhotos = photos
    .map((photo, index) => ({
      filename: text(photo.filename || `delivery-${index + 1}.jpg`, 120),
      mimeType: text(photo.mimeType || "image/jpeg", 80),
      dataUrl: String(photo.dataUrl || photo.webPath || ""),
      storageRef: text(photo.storageRef, 240),
    }))
    .filter((photo) => isDataUrl(photo.dataUrl) || photo.storageRef);
  if (!normalizedPhotos.length) errors.push("At least one delivery photo is required.");

  const status = normalizeMilestone(job.status || input.status);
  if (status && status !== "arrived_delivery" && status !== "pod_completed") {
    errors.push("ePOD can be completed after Arrived Delivery.");
  }

  const capturedAt = input.capturedAt ? new Date(input.capturedAt) : new Date();
  if (Number.isNaN(capturedAt.getTime())) errors.push("capturedAt must be an ISO timestamp.");

  const location = normalizeEpodLocation(input.location || input.gps || input);
  const record = {
    id: text(input.id, 80) || `epod-${Date.now().toString(36)}`,
    jobId: text(input.jobId || input.orderId || input.loadId, 80),
    orderId: text(input.orderId, 80),
    loadId: text(input.loadId, 80),
    recipientName,
    signatureDataUrl: isDataUrl(signature) ? signature : "",
    signatureRef: text(input.signatureRef, 240) || (isDataUrl(signature) ? `inline:${recipientName}` : ""),
    photos: normalizedPhotos,
    notes: text(input.notes || input.deliveryNotes, 1000),
    discrepancy: Boolean(input.discrepancy),
    discrepancyNote: text(input.discrepancyNote, 500),
    location,
    capturedAt: Number.isNaN(capturedAt.getTime()) ? new Date().toISOString() : capturedAt.toISOString(),
    timezone: "UTC",
  };

  return { ok: errors.length === 0, errors, code: errors.length ? EPOD_CODE : null, epod: record };
}

export function completeEpod(job = {}, input = {}) {
  if (isTerminalMilestone(job.status) && job.epod) {
    return { ok: true, alreadyComplete: true, epod: job.epod, job };
  }
  const check = validateEpod(input, job);
  if (!check.ok) return check;
  const epod = {
    ...check.epod,
    jobId: check.epod.jobId || job.id || job.orderId || job.loadId,
    orderId: check.epod.orderId || job.orderId || job.id,
    loadId: check.epod.loadId || job.loadId,
  };
  return {
    ok: true,
    epod,
    job: {
      ...job,
      status: "pod_completed",
      epod,
      documents: [...new Set([...(job.documents || []).filter((item) => item !== "POD pending"), "ePOD certificate"])],
      milestones: [...new Set([...(job.milestones || []), "arrived_delivery", "pod_completed"])],
    },
  };
}

export function epodCertificate(epod = {}, job = {}) {
  return {
    title: "HaulSmart electronic proof of delivery",
    certificateId: epod.id,
    jobReference: epod.loadId || job.loadId || job.id,
    orderId: epod.orderId || job.orderId || job.id,
    recipientName: epod.recipientName,
    capturedAt: epod.capturedAt,
    timezone: "UTC",
    location: epod.location,
    notes: epod.notes,
    discrepancy: Boolean(epod.discrepancy),
    discrepancyNote: epod.discrepancyNote || "",
    photoCount: (epod.photos || []).length,
    signaturePresent: Boolean(epod.signatureDataUrl || epod.signatureRef),
    printable: true,
  };
}
