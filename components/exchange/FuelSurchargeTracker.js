import { useMemo, useState } from "react";
import styles from "@/styles/pages/exchange.module.css";
import { PROPULSION_TYPES } from "@/lib/exchange/catalog.js";
import { calculateFuelSurcharge, getRegionalBenchmarks, previewRegionalFsc } from "@/lib/exchange/fuelSurcharge.js";
import { formatMoney, round } from "@/lib/exchange/units.js";

function unitSuffix(fuel, regionId) {
  if (fuel?.unit === "per-kwh") return "/kWh";
  if (fuel?.unit === "per-kg") return "/kg";
  if (fuel?.unit === "per-dge" || fuel?.unit === "per-gallon") return "/gal";
  return regionId === "us" ? "/gal" : "/L";
}

function fuelPrice(fuel, regionId, currency) {
  if (!fuel) return "—";
  const unit = unitSuffix(fuel, regionId);
  if (regionId === "uk-eu") {
    if (currency === "EUR") return `${fuel.eur} EUR${unit}`;
    return `${fuel.gbp} GBP${unit} · ${fuel.eur} EUR${unit}`;
  }
  if (regionId === "us") return `${fuel.usd} USD${unit}`;
  if (regionId === "au") return `${fuel.aud} AUD${unit}`;
  return `${fuel.usd} USD${unit}`;
}

export default function FuelSurchargeTracker({ cfg, compact = false }) {
  const benchmarks = getRegionalBenchmarks(cfg.id);
  const preview = previewRegionalFsc(cfg.id);
  const [vehicleSize, setVehicleSize] = useState(cfg.vehicleSizes[Math.min(2, cfg.vehicleSizes.length - 1)].id);
  const [propulsion, setPropulsion] = useState("diesel");
  const [distance, setDistance] = useState(cfg.id === "us" ? 500 : 500);
  const [baseHaulage, setBaseHaulage] = useState(preview.baseHaulage || 1200);
  const calc = useMemo(() => calculateFuelSurcharge({
    region: cfg.id,
    vehicleSize,
    propulsion,
    distanceKm: cfg.id === "us" ? undefined : Number(distance),
    distanceMiles: cfg.id === "us" ? Number(distance) : undefined,
    baseRate: Number(baseHaulage) || 0,
    currency: cfg.id === "uk-eu" ? "GBP" : cfg.defaultCurrency,
  }), [cfg, vehicleSize, propulsion, distance, baseHaulage]);

  return (
    <section className={styles.card} aria-labelledby="fsc-tracker-title">
      <h2 id="fsc-tracker-title">Fuel Surcharge & Green Rates Tracker · {cfg.label}</h2>
      <p className={styles.muted}>
        {benchmarks.updatedLabel}: {new Date(benchmarks.updatedAt).toLocaleString(cfg.locale)} · {benchmarks.source}
        {benchmarks.liveOverride ? " · live override active" : " · deterministic offline benchmark"}
      </p>
      <div className={styles.fuelGrid}>
        {PROPULSION_TYPES.map((item) => (
          <article key={item.id} className={styles.fuelCard}>
            <strong>{item.shortLabel}</strong>
            <p>{fuelPrice(benchmarks.fuels[item.id], cfg.id, cfg.id === "uk-eu" ? "GBP" : cfg.defaultCurrency)}</p>
            <p className={styles.muted}>{benchmarks.fuels[item.id]?.label}</p>
          </article>
        ))}
      </div>
      <p>
        Live diesel FSC {preview.fscPercent}% · {preview.surchargePerDistance} {preview.currency}/{preview.distanceUnit}
        {" "}({preview.formula.note})
      </p>
      {!compact && (
        <>
          <h3>Quick calculator</h3>
          <div className={styles.filters}>
            <label className={styles.field}>Vehicle
              <select value={vehicleSize} onChange={(e) => setVehicleSize(e.target.value)}>
                {cfg.vehicleSizes.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            <label className={styles.field}>Propulsion
              <select value={propulsion} onChange={(e) => setPropulsion(e.target.value)}>
                {PROPULSION_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            <label className={styles.field}>Distance ({cfg.id === "us" ? "mi" : "km"})
              <input type="number" value={distance} onChange={(e) => setDistance(Number(e.target.value))} />
            </label>
            <label className={styles.field}>Base haulage
              <input type="number" value={baseHaulage} onChange={(e) => setBaseHaulage(Number(e.target.value))} />
            </label>
          </div>
          <p className={styles.rateBreakdown}>
            Base {formatMoney(calc.baseHaulage, calc.currency, cfg.id)} + FSC {formatMoney(calc.surchargeTotal, calc.currency, cfg.id)}
            {" "}= All-in {formatMoney(calc.allInTotal, calc.currency, cfg.id)}
          </p>
          <p className={styles.muted}>{calc.formula.breakdown}</p>
          {calc.co2SavedKg > 0 && <p className={styles.co2Pill}>CO₂ saved vs diesel: {round(calc.co2SavedKg, 1)} kg</p>}
        </>
      )}
    </section>
  );
}
