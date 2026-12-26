import { useMemo, useState } from "react";
import styles from "@/styles/pages/exchange.module.css";
import { catalogForRegion, catalogLabel, getPropulsion, PROPULSION_TYPES } from "@/lib/exchange/catalog.js";
import { estimateRoute } from "@/lib/exchange/geo.js";
import { round } from "@/lib/exchange/units.js";
import {
  assignDriversToVehicle,
  assignJobResources,
  driversForVehicle,
  evaluateJobAssignment,
  normalizeDriver,
  normalizeVehicle,
  primaryDriverForVehicle,
  validateDriver,
  validateVehicle,
} from "@/lib/ops/fleet.js";

const emptyVehicle = (cfg) => ({
  registration: "",
  bodyType: catalogForRegion(cfg.id)[0]?.id || "curtainsider",
  vehicleSize: cfg.vehicleSizes?.[0]?.id || "",
  propulsion: "diesel",
  region: cfg.id,
  active: true,
});

const emptyDriver = (cfg) => ({
  fullName: "",
  phone: "",
  email: "",
  licenceType: cfg.id === "us" ? "CDL" : "HGV",
  licenceNumber: "",
  adrClasses: "",
  operatorLicence: true,
  internationalLicence: true,
  region: cfg.id,
  active: true,
});

export function JobAssignmentForm({ state, setState, order, load, setNotice, setNoticeTone }) {
  const vehicles = (state.fleetVehicles || []).filter((row) => row.active !== false);
  const [vehicleId, setVehicleId] = useState(order?.vehicleId || vehicles[0]?.id || "");
  const linked = driversForVehicle(state.vehicleDriverLinks, vehicleId);
  const drivers = (state.drivers || []).filter((row) => row.active !== false && (!linked.length || linked.some((link) => link.driverId === row.id)));
  const primary = primaryDriverForVehicle(state.vehicleDriverLinks, vehicleId);
  const [driverId, setDriverId] = useState(order?.driverId || primary?.driverId || drivers[0]?.id || "");
  const vehicle = vehicles.find((row) => row.id === vehicleId);
  const driver = (state.drivers || []).find((row) => row.id === driverId);
  const check = evaluateJobAssignment({ load: load || order, vehicle, driver });

  return (
    <form className={styles.card} onSubmit={(event) => {
      event.preventDefault();
      const result = assignJobResources(state, { orderId: order?.id, loadId: load?.id || order?.loadId, vehicleId, driverId });
      if (!result.ok) {
        setNoticeTone?.("alert");
        setNotice?.(result.errors.join(" "));
        return;
      }
      setState(result.state);
      setNoticeTone?.("ok");
      setNotice?.(`${vehicle.registration} and ${driver.fullName} assigned to ${load?.id || order?.loadId}.`);
    }}>
      <h3>Assign vehicle and driver</h3>
      <label className={styles.field}>Vehicle
        <select value={vehicleId} onChange={(e) => { setVehicleId(e.target.value); setDriverId(primaryDriverForVehicle(state.vehicleDriverLinks, e.target.value)?.driverId || ""); }}>
          {vehicles.map((row) => <option key={row.id} value={row.id}>{row.registration} · {catalogLabel(row.bodyType)}</option>)}
        </select>
      </label>
      <label className={styles.field}>Driver
        <select value={driverId} onChange={(e) => setDriverId(e.target.value)}>
          {(drivers.length ? drivers : state.drivers || []).map((row) => <option key={row.id} value={row.id}>{row.fullName}</option>)}
        </select>
      </label>
      {!check.ok && <p className={styles.alert}>{check.reasons.map((reason) => reason.message).join(" ")}</p>}
      {check.ok && <p className={styles.ok}>Qualification and equipment checks passed.</p>}
      <button className={styles.primary} type="submit" disabled={!check.ok}>Assign to job</button>
    </form>
  );
}

export default function FleetDrivers({ state, setState, cfg, setNotice, setNoticeTone }) {
  const [vehicleForm, setVehicleForm] = useState(emptyVehicle(cfg));
  const [driverForm, setDriverForm] = useState(emptyDriver(cfg));
  const [editingVehicle, setEditingVehicle] = useState("");
  const [editingDriver, setEditingDriver] = useState("");
  const [linkVehicleId, setLinkVehicleId] = useState(state.fleetVehicles?.[0]?.id || "");
  const [origin, setOrigin] = useState(cfg.id === "us" ? "Dallas" : cfg.id === "au" ? "Sydney" : cfg.id === "asia" ? "Singapore" : "Manchester");
  const [destination, setDestination] = useState(cfg.id === "us" ? "Chicago" : cfg.id === "au" ? "Melbourne" : cfg.id === "asia" ? "Kuala Lumpur" : "Rotterdam");
  const route = estimateRoute(origin, destination);
  const fuel = route.ok ? round(route.distanceKm * 0.32, 0) : 0;
  const tolls = route.ok ? round(route.distanceKm * 0.11, 0) : 0;
  const catalog = useMemo(() => catalogForRegion(cfg.id).filter((item) => item.kind === "body"), [cfg.id]);
  const selectedLinks = driversForVehicle(state.vehicleDriverLinks, linkVehicleId);

  function saveVehicle(event) {
    event.preventDefault();
    const check = validateVehicle({ ...vehicleForm, id: editingVehicle || undefined, region: cfg.id });
    if (!check.ok) { setNoticeTone("alert"); setNotice(check.errors.join(" ")); return; }
    const fleetVehicles = editingVehicle
      ? state.fleetVehicles.map((row) => (row.id === editingVehicle ? check.vehicle : row))
      : [check.vehicle, ...(state.fleetVehicles || [])];
    setState({ ...state, fleetVehicles });
    setVehicleForm(emptyVehicle(cfg));
    setEditingVehicle("");
    setNoticeTone("ok");
    setNotice(`Vehicle ${check.vehicle.registration} saved.`);
  }

  function saveDriver(event) {
    event.preventDefault();
    const check = validateDriver({ ...driverForm, id: editingDriver || undefined, region: cfg.id });
    if (!check.ok) { setNoticeTone("alert"); setNotice(check.errors.join(" ")); return; }
    const drivers = editingDriver
      ? state.drivers.map((row) => (row.id === editingDriver ? check.driver : row))
      : [check.driver, ...(state.drivers || [])];
    setState({ ...state, drivers });
    setDriverForm(emptyDriver(cfg));
    setEditingDriver("");
    setNoticeTone("ok");
    setNotice(`Driver ${check.driver.fullName} saved.`);
  }

  return (
    <section>
      <h1>Fleet & Drivers</h1>
      <p className={styles.muted}>Manage vehicles, drivers, and primary assignments for {cfg.label}.</p>
      <div className={styles.split}>
        <form className={styles.card} onSubmit={saveVehicle}>
          <h2>{editingVehicle ? "Edit vehicle" : "Add vehicle"}</h2>
          <label className={styles.field}>Registration / plate<input value={vehicleForm.registration} onChange={(e) => setVehicleForm({ ...vehicleForm, registration: e.target.value })} /></label>
          <label className={styles.field}>Equipment / trailer
            <select value={vehicleForm.bodyType} onChange={(e) => setVehicleForm({ ...vehicleForm, bodyType: e.target.value })}>
              {catalog.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label className={styles.field}>Propulsion / Green Fleet
            <select value={vehicleForm.propulsion} onChange={(e) => setVehicleForm({ ...vehicleForm, propulsion: e.target.value })}>
              {PROPULSION_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label className={styles.check}><input type="checkbox" checked={vehicleForm.active} onChange={(e) => setVehicleForm({ ...vehicleForm, active: e.target.checked })} /> Active</label>
          <button className={styles.primary} type="submit">{editingVehicle ? "Update vehicle" : "Add vehicle"}</button>
        </form>
        <form className={styles.card} onSubmit={saveDriver}>
          <h2>{editingDriver ? "Edit driver" : "Add driver"}</h2>
          <label className={styles.field}>Full name<input value={driverForm.fullName} onChange={(e) => setDriverForm({ ...driverForm, fullName: e.target.value })} /></label>
          <label className={styles.field}>Phone<input value={driverForm.phone} onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })} /></label>
          <label className={styles.field}>Email<input value={driverForm.email} onChange={(e) => setDriverForm({ ...driverForm, email: e.target.value })} /></label>
          <label className={styles.field}>Licence type<input value={driverForm.licenceType} onChange={(e) => setDriverForm({ ...driverForm, licenceType: e.target.value })} /></label>
          <label className={styles.field}>HGV / CDL / commercial licence<input value={driverForm.licenceNumber} onChange={(e) => setDriverForm({ ...driverForm, licenceNumber: e.target.value })} /></label>
          <label className={styles.field}>ADR / DG classes<input value={driverForm.adrClasses} onChange={(e) => setDriverForm({ ...driverForm, adrClasses: e.target.value })} placeholder="3, 8, 9" /></label>
          <label className={styles.check}><input type="checkbox" checked={driverForm.operatorLicence} onChange={(e) => setDriverForm({ ...driverForm, operatorLicence: e.target.checked })} /> Operator / HGV authority held</label>
          <label className={styles.check}><input type="checkbox" checked={driverForm.active} onChange={(e) => setDriverForm({ ...driverForm, active: e.target.checked })} /> Active</label>
          <button className={styles.primary} type="submit">{editingDriver ? "Update driver" : "Add driver"}</button>
        </form>
      </div>

      <div className={styles.grid}>
        {(state.fleetVehicles || []).map((vehicle) => {
          const primary = primaryDriverForVehicle(state.vehicleDriverLinks, vehicle.id);
          const driver = (state.drivers || []).find((row) => row.id === primary?.driverId);
          return (
            <article key={vehicle.id} className={styles.card}>
              <h3>{vehicle.registration}</h3>
              <p>{catalogLabel(vehicle.bodyType)} · {getPropulsion(vehicle.propulsion).shortLabel}</p>
              <p>{vehicle.active ? "Active" : "Inactive"} · {vehicle.region}</p>
              <p className={styles.muted}>Primary driver: {driver?.fullName || "Unassigned"}</p>
              <button className={styles.ghost} type="button" onClick={() => { setEditingVehicle(vehicle.id); setVehicleForm(normalizeVehicle(vehicle)); }}>Edit</button>
            </article>
          );
        })}
      </div>

      <div className={styles.grid}>
        {(state.drivers || []).map((driver) => (
          <article key={driver.id} className={styles.card}>
            <h3>{driver.fullName}</h3>
            <p>{driver.licenceType} {driver.licenceNumber}</p>
            <p>{driver.phone} · {driver.email}</p>
            <p className={styles.muted}>ADR {driver.adrClasses?.join(", ") || "none"} · {driver.region}</p>
            <button className={styles.ghost} type="button" onClick={() => { setEditingDriver(driver.id); setDriverForm({ ...normalizeDriver(driver), adrClasses: (driver.adrClasses || []).join(", ") }); }}>Edit</button>
          </article>
        ))}
      </div>

      <form className={styles.card} onSubmit={(event) => {
        event.preventDefault();
        const form = /** @type {HTMLFormElement} */ (event.currentTarget);
        const driverIds = [...form.querySelectorAll("input[name=driver]:checked")].map((input) => /** @type {HTMLInputElement} */ (input).value);
        const primaryDriverId = /** @type {HTMLInputElement | null} */ (form.querySelector("input[name=primary]:checked"))?.value;
        const result = assignDriversToVehicle(state.vehicleDriverLinks, { vehicleId: linkVehicleId, driverIds, primaryDriverId });
        if (!result.ok) { setNoticeTone("alert"); setNotice(result.errors.join(" ")); return; }
        setState({ ...state, vehicleDriverLinks: result.links });
        setNoticeTone("ok");
        setNotice("Vehicle-driver assignment updated.");
      }}>
        <h2>Assign drivers to a vehicle</h2>
        <label className={styles.field}>Vehicle
          <select value={linkVehicleId} onChange={(e) => setLinkVehicleId(e.target.value)}>
            {(state.fleetVehicles || []).map((row) => <option key={row.id} value={row.id}>{row.registration}</option>)}
          </select>
        </label>
        {(state.drivers || []).map((driver) => (
          <label key={driver.id} className={styles.check}>
            <input type="checkbox" name="driver" value={driver.id} defaultChecked={selectedLinks.some((link) => link.driverId === driver.id)} />
            {driver.fullName}
            <input type="radio" name="primary" value={driver.id} defaultChecked={selectedLinks.some((link) => link.driverId === driver.id && link.primary)} />
            Primary
          </label>
        ))}
        <button className={styles.primary} type="submit">Save assignment</button>
      </form>

      <div className={styles.card}>
        <h2>HGV route calculator</h2>
        <div className={styles.filters}>
          <label className={styles.field}>From<input value={origin} onChange={(e) => setOrigin(e.target.value)} /></label>
          <label className={styles.field}>To<input value={destination} onChange={(e) => setDestination(e.target.value)} /></label>
        </div>
        {route.ok ? <p>{route.distanceKm} km · {route.durationHours} h · fuel ~{fuel} · tolls ~{tolls} · margin uses AI rate minus cost.</p> : <p>{route.message}</p>}
      </div>
    </section>
  );
}
