import { useEffect, useRef } from "react";
import styles from "@/styles/pages/exchange.module.css";

export default function SignaturePad({ onChange }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    ctx.strokeStyle = "#142238";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";

    function point(event) {
      const rect = canvas.getBoundingClientRect();
      const source = event.touches ? event.touches[0] : event;
      return { x: source.clientX - rect.left, y: source.clientY - rect.top };
    }
    function start(event) {
      event.preventDefault();
      drawing.current = true;
      const { x, y } = point(event);
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
    function move(event) {
      if (!drawing.current) return;
      event.preventDefault();
      const { x, y } = point(event);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    function end() {
      if (!drawing.current) return;
      drawing.current = false;
      onChange?.(canvas.toDataURL("image/png"));
    }
    canvas.addEventListener("mousedown", start);
    canvas.addEventListener("mousemove", move);
    window.addEventListener("mouseup", end);
    canvas.addEventListener("touchstart", start, { passive: false });
    canvas.addEventListener("touchmove", move, { passive: false });
    canvas.addEventListener("touchend", end);
    return () => {
      canvas.removeEventListener("mousedown", start);
      canvas.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", end);
      canvas.removeEventListener("touchstart", start);
      canvas.removeEventListener("touchmove", move);
      canvas.removeEventListener("touchend", end);
    };
  }, [onChange]);

  function clear() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    onChange?.("");
  }

  return (
    <div className={styles.signaturePad}>
      <canvas ref={canvasRef} width={520} height={180} aria-label="Recipient signature" />
      <button className={styles.ghost} type="button" onClick={clear}>Clear signature</button>
    </div>
  );
}
