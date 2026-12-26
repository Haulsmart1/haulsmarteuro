import { useEffect, useState } from "react";
import styles from "@/styles/pages/exchange.module.css";
import { captureDocumentPhoto } from "@/lib/native/device.js";

/**
 * Camera / photo capture with Capacitor on device and HTML file input on web.
 * @param {{ label?: string, onCapture: (photo: { filename: string, dataUrl: string, mimeType: string, source: string }) => void }} props
 */
export default function DocumentCapture({ label = "Scan document", onCapture }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (!busy) return undefined;
    const clear = () => setBusy(false);
    window.addEventListener("focus", clear);
    return () => window.removeEventListener("focus", clear);
  }, [busy]);

  async function run(source) {
    setBusy(true);
    setError("");
    try {
      const photo = await captureDocumentPhoto({ source });
      setPreview(photo.dataUrl || photo.webPath || "");
      onCapture(photo);
    } catch (err) {
      setError(err?.message || "Could not capture the document.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.capture}>
      <div className={styles.row}>
        <button className={styles.primary} type="button" disabled={busy} onClick={() => run("camera")}>
          {busy ? "Opening camera…" : label}
        </button>
        <button className={styles.ghost} type="button" disabled={busy} onClick={() => run("photos")}>
          Choose photo
        </button>
      </div>
      {preview && <img className={styles.preview} src={preview} alt="Captured document preview" />}
      {error && <p className={styles.alert}>{error}</p>}
    </div>
  );
}
