import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";
import styles from "@/styles/pages/exchange.module.css";
import { REGIONS, REGION_IDS, getRegion, defaultSettingsForRegion } from "@/lib/exchange/regions.js";
import { loadExchangeState, loadRegionPreference, saveExchangeState, saveRegionPreference } from "@/lib/exchange/store.js";
import { parseSearchQuery } from "@/lib/exchange/searchParser.js";
import { parseFreightIntake } from "@/lib/exchange/intakeParser.js";
import { evaluatePostingGuard } from "@/lib/exchange/postingGuard.js";
import { suggestMarketRate } from "@/lib/exchange/pricing.js";
import { rankCarriers, rankBackhauls } from "@/lib/exchange/matching.js";
import { calculateLiability } from "@/lib/exchange/liability.js";
import { estimateRoute, routeDistanceKm } from "@/lib/exchange/geo.js";
import { parseComplianceDocument } from "@/lib/exchange/compliance.js";
import { draftNegotiationReply, translateText } from "@/lib/exchange/negotiation.js";
import { validateCounterOffer, acceptCounterOffer, acceptLoad } from "@/lib/exchange/counterOffer.js";
import { ADR_CLASSES, PROPULSION_TYPES, catalogForRegion, catalogLabel, getPropulsion } from "@/lib/exchange/catalog.js";
import { calculateFuelSurcharge } from "@/lib/exchange/fuelSurcharge.js";
import { specialistCounterOfferPreset } from "@/lib/exchange/pricing.js";
import { evaluateCarrierQualification, complianceForRegion, normalizeQualifications } from "@/lib/exchange/qualification.js";
import { summarizeRateInclusions, validateRateInclusions } from "@/lib/exchange/rateInclusions.js";
import FuelSurchargeTracker from "@/components/exchange/FuelSurchargeTracker.js";
import RateInclusionsFields from "@/components/exchange/RateInclusionsFields.js";
import QualificationLock from "@/components/exchange/QualificationLock.js";
import { convertDistance, formatMoney, kmToMiles, round } from "@/lib/exchange/units.js";
import { parseAdr, verifyAdrCompliance } from "@/lib/exchange/adr.js";
import { loadAppMode, saveAppMode } from "@/lib/exchange/store.js";
import { DISPATCHER_MORE, parseDeepLink, tabsForMode } from "@/lib/exchange/mobile.js";
import { listenForDeepLinks, nativePlatform, registerPushNotifications } from "@/lib/native/device.js";
import { isNativeAppClient, nativeFetchHeaders } from "@/lib/native/shell.js";
import { DEFAULT_PUSH_PREFS, normalizePushPrefs } from "@/lib/exchange/pushRegister.js";
import DocumentCapture from "@/components/exchange/DocumentCapture.js";
import { DriverDocs, DriverGps, DriverLoads, DriverStatus } from "@/components/exchange/DriverMode.js";
import FleetDrivers, { JobAssignmentForm } from "@/components/exchange/FleetDrivers.js";
import IntegrationsPanel from "@/components/exchange/IntegrationsPanel.js";
import EpodCertificate from "@/components/exchange/EpodCertificate.js";
import PaywallGate from "@/components/billing/PaywallGate.js";
import { getSupabaseClient } from "@/lib/supabaseClient.js";
import { canAccessExchange } from "@/lib/billing/paywall.js";
import { REGION_DISPLAY } from "@/lib/billing/pricing.js";

const VIEWS = [
  ["dashboard", "Dashboard"],
  ["loads", "Search loads"],
  ["create-freight", "Create freight"],
  ["vehicles", "Vehicle exchange"],
  ["orders", "Orders"],
  ["tracking", "Live tracking"],
  ["fleet", "Fleet & Drivers"],
  ["integrations", "Integrations & API"],
  ["contractors", "Contractors"],
  ["messenger", "Messenger"],
  ["intake", "AI intake"],
  ["compliance", "Compliance OCR"],
  ["settings", "Settings"],
  ["driver-loads", "Assigned loads"],
  ["driver-status", "Status"],
  ["driver-gps", "Live GPS"],
  ["driver-docs", "CMR / POD"],
];

async function api(action, body, token) {
  try {
    const response = await fetch(`/api/exchange/${action}/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...nativeFetchHeaders(token),
      },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    return { ...data, httpStatus: response.status };
  } catch {
    return null;
  }
}

async function loadBilling(token) {
  try {
    const response = await fetch("/api/billing/status/", {
      headers: nativeFetchHeaders(token),
      cache: "no-store",
    });
    return await response.json();
  } catch {
    return { authenticated: false, billing_configured: false, onboarding_paid: false, load_credits: 0, subscribed_regions: [] };
  }
}

export default function ExchangeApp({ nativeShell: nativeFromServer = false }) {
  const router = useRouter();
  const view = String(router.query.view?.[0] || "dashboard");
  const queryRegion = typeof router.query.region === "string" ? router.query.region : "";
  const [region, setRegion] = useState("uk-eu");
  const [state, setState] = useState(null);
  const [command, setCommand] = useState("");
  const [filters, setFilters] = useState({});
  const [selectedId, setSelectedId] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState("ok");
  const [intakeDraft, setIntakeDraft] = useState(null);
  const [mode, setMode] = useState("dispatcher");
  const [moreOpen, setMoreOpen] = useState(false);
  const [token, setToken] = useState("");
  const [billing, setBilling] = useState(null);
  const [nativeShell, setNativeShell] = useState(nativeFromServer);
  const cfg = getRegion(region);

  useEffect(() => {
    setNativeShell(nativeFromServer || isNativeAppClient());
  }, [nativeFromServer]);

  useEffect(() => {
    if (!router.isReady) return;
    const next = loadRegionPreference(queryRegion);
    setRegion(next);
    const cached = loadExchangeState(next);
    setState({
      ...cached,
      loads: [],
      vehicleOffers: [],
      orders: [],
      threads: [],
      counterOffers: [],
      demo: false,
      settings: cached.settings || defaultSettingsForRegion(/** @type {import("@/lib/exchange/regions.js").RegionId} */ (next)),
    });
    setMode(loadAppMode());
  }, [router.isReady, queryRegion]);

  useEffect(() => {
    let active = true;
    async function refreshBilling() {
      const client = getSupabaseClient();
      const session = client ? await client.auth.getSession() : null;
      const nextToken = session?.data?.session?.access_token || "";
      const status = await loadBilling(nextToken);
      if (!active) return;
      setToken(nextToken);
      setBilling(status);
    }
    refreshBilling();
    return () => { active = false; };
  }, [region]);

  useEffect(() => {
    if (state) saveExchangeState(state);
  }, [state]);

  useEffect(() => {
    if (!token || !region) return undefined;
    let active = true;
    api("workspace", { region }, token).then((remote) => {
      if (!active || !remote || remote.httpStatus >= 400 || !Array.isArray(remote.loads)) return;
      setState((current) => ({
        ...(current || {}),
        ...remote,
        region,
        settings: remote.settings || current?.settings,
        widgets: remote.widgets || current?.widgets,
        demo: false,
      }));
    });
    return () => { active = false; };
  }, [token, region, billing?.onboarding_paid]);

  useEffect(() => {
    let stop = () => {};
    listenForDeepLinks((url) => {
      const parsed = parseDeepLink(url);
      const nextRegion = parsed.region || region;
      if (parsed.region) {
        saveRegionPreference(parsed.region);
        setRegion(parsed.region);
        setState(loadExchangeState(parsed.region));
      }
      router.push({ pathname: parsed.path, query: nextRegion ? { region: nextRegion } : {} });
    }).then((unsub) => {
      stop = unsub;
    });
    return () => stop();
  }, [region, router]);

  function switchRegion(next) {
    saveRegionPreference(next);
    setRegion(next);
    setState(loadExchangeState(next));
    setSelectedId("");
    router.replace({ pathname: `/exchange/${view}`, query: { region: next } }, undefined, { shallow: true });
  }

  function go(next) {
    setNotice("");
    setMoreOpen(false);
    router.push({ pathname: `/exchange/${next}`, query: { region } });
  }

  function switchMode(next) {
    saveAppMode(next);
    setMode(next);
    go(next === "driver" ? "driver-loads" : "dashboard");
  }

  async function runCommand(event) {
    event.preventDefault();
    const remote = await api("parse-search", { text: command, region }, token);
    if (remote?.httpStatus === 402) {
      setNoticeTone("alert");
      setNotice(remote.error || "Prepaid access is required before searching the board.");
      return;
    }
    const parsed = remote?.raw ? remote : parseSearchQuery(command, undefined, region);
    setFilters(parsed);
    setNoticeTone("ok");
    setNotice(`Search parsed for ${cfg.label}: ${parsed.origin?.city || parsed.origin?.postcode || "any"} → ${parsed.destination?.city || parsed.destination?.postcode || "any"}`);
    go("loads");
  }

  if (!state) return <div className={styles.shell}><p style={{ padding: 24 }}>Loading exchange…</p></div>;
  const selected = state.loads.find((load) => load.id === selectedId) || null;
  const unlocked = Boolean(billing && canAccessExchange({
    onboarding_paid: billing.onboarding_paid,
    role: billing.role,
    load_credits: billing.load_credits,
    subscribed_regions: billing.subscribed_regions,
    carrier_paid_until: billing.carrier_paid_until,
  }, region, billing.subscriptions));

  return (
    <div className={styles.shell}>
      <Head>
        <title>{cfg.label} freight exchange | HaulSmart</title>
        <meta name="description" content={`AI-driven ${cfg.label} freight exchange with regional compliance, pricing and negotiation.`} />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </Head>
      <header className={styles.top}>
        <Link href="/" className={styles.brand}>HAUL<span>SMART</span></Link>
        <div className={styles.modeSwitch} role="group" aria-label="Workspace mode">
          <button type="button" aria-pressed={mode === "dispatcher"} onClick={() => switchMode("dispatcher")}>Dispatcher</button>
          <button type="button" aria-pressed={mode === "driver"} onClick={() => switchMode("driver")}>Driver</button>
        </div>
        <div className={styles.region} role="group" aria-label="Region switcher">
          {REGION_IDS.map((id) => (
            <button key={id} type="button" aria-pressed={region === id} onClick={() => switchRegion(id)}>{REGIONS[id].shortLabel}</button>
          ))}
        </div>
        {unlocked && mode === "dispatcher" && (
          <form className={styles.command} onSubmit={runCommand}>
            <input value={command} onChange={(e) => setCommand(e.target.value)} placeholder={cfg.laneHint} aria-label="Natural language search" />
            <button className={styles.primary} type="submit">Search</button>
          </form>
        )}
        {!nativeShell && <Link href="/billing" className={`${styles.ghost} ${styles.signIn}`}>Billing</Link>}
        {billing?.authenticated ? (
          <button type="button" className={`${styles.ghost} ${styles.signIn}`} onClick={async () => {
            const client = getSupabaseClient();
            await client?.auth.signOut();
            setToken("");
            setBilling({ authenticated: false, billing_configured: false, onboarding_paid: false, load_credits: 0, subscribed_regions: [] });
          }}>Sign out</button>
        ) : (
          <Link href="/login?next=/exchange" className={`${styles.ghost} ${styles.signIn}`}>Sign in</Link>
        )}
      </header>
      {!billing ? (
        <main className={styles.main}><p style={{ padding: 24 }}>Checking prepaid access…</p></main>
      ) : !unlocked ? (
        <main className={styles.main}>
          {!nativeShell && <FuelSurchargeTracker cfg={cfg} compact />}
          <PaywallGate
            billing={billing}
            token={token}
            nativeShell={nativeShell}
            onSignOut={async () => {
              const client = getSupabaseClient();
              await client?.auth.signOut();
              setToken("");
              setBilling({ authenticated: false, billing_configured: false, onboarding_paid: false, load_credits: 0, subscribed_regions: [] });
            }}
          />
        </main>
      ) : (
      <div className={styles.layout}>
        <nav className={styles.nav} aria-label="Exchange workspace">
          {(mode === "driver" ? VIEWS.filter(([id]) => id.startsWith("driver-") || id === "settings") : VIEWS.filter(([id]) => !id.startsWith("driver-"))).map(([id, label]) => (
            <button key={id} type="button" aria-current={view === id ? "page" : undefined} onClick={() => go(id)}>{label}</button>
          ))}
        </nav>
        <main className={styles.main}>
          <p className={styles.banner}>
            Prepaid {billing.role || "account"} access is active for {cfg.label}.
            {billing.role === "forwarder"
              ? ` ${billing.load_credits} load credit${billing.load_credits === 1 ? "" : "s"} remaining.`
              : ` ${billing.vehicle_count || 0} vehicle${billing.vehicle_count === 1 ? "" : "s"} · paid until ${billing.carrier_paid_until ? new Date(billing.carrier_paid_until).toLocaleDateString("en-GB") : "n/a"} · ${(billing.subscribed_regions || []).map((id) => REGION_DISPLAY[id]?.label || id).join(", ")}.`}
            {!nativeShell && <>{" "}<Link href="/billing">Top up or renew</Link></>}
          </p>
          {notice && <p className={noticeTone === "alert" ? styles.alert : styles.ok}>{notice}</p>}
          {mode === "dispatcher" && view === "dashboard" && <Dashboard state={state} setState={setState} cfg={cfg} />}
          {mode === "dispatcher" && view === "loads" && <Loads state={state} setState={setState} cfg={cfg} filters={filters} setFilters={setFilters} selected={selected} setSelectedId={setSelectedId} setNotice={setNotice} setNoticeTone={setNoticeTone} token={token} />}
          {mode === "dispatcher" && view === "create-freight" && <CreateFreight state={state} setState={setState} cfg={cfg} setNotice={setNotice} setNoticeTone={setNoticeTone} intakeDraft={intakeDraft} token={token} />}
          {mode === "dispatcher" && view === "vehicles" && <Vehicles state={state} setState={setState} cfg={cfg} />}
          {mode === "dispatcher" && view === "orders" && <Orders state={state} setState={setState} cfg={cfg} setNotice={setNotice} setNoticeTone={setNoticeTone} />}
          {mode === "dispatcher" && view === "tracking" && <Tracking state={state} setState={setState} cfg={cfg} />}
          {mode === "dispatcher" && view === "fleet" && <FleetDrivers state={state} setState={setState} cfg={cfg} setNotice={setNotice} setNoticeTone={setNoticeTone} />}
          {mode === "dispatcher" && view === "integrations" && <IntegrationsPanel setNotice={setNotice} setNoticeTone={setNoticeTone} />}
          {mode === "dispatcher" && view === "contractors" && <Contractors state={state} setState={setState} token={token} />}
          {mode === "dispatcher" && view === "messenger" && <Messenger state={state} setState={setState} cfg={cfg} selected={selected} token={token} />}
          {mode === "dispatcher" && view === "intake" && <Intake cfg={cfg} setNotice={setNotice} setNoticeTone={setNoticeTone} setIntakeDraft={setIntakeDraft} go={go} />}
          {mode === "dispatcher" && view === "compliance" && <Compliance cfg={cfg} setState={setState} />}
          {view === "settings" && <Settings state={state} setState={setState} cfg={cfg} setNotice={setNotice} setNoticeTone={setNoticeTone} token={token} />}
          {(mode === "driver" || view.startsWith("driver-")) && view === "driver-loads" && <DriverLoads state={state} cfg={cfg} />}
          {view === "driver-status" && <DriverStatus state={state} setState={setState} setNotice={setNotice} setNoticeTone={setNoticeTone} />}
          {view === "driver-gps" && <DriverGps state={state} setState={setState} cfg={cfg} setNotice={setNotice} setNoticeTone={setNoticeTone} />}
          {view === "driver-docs" && <DriverDocs state={state} setState={setState} cfg={cfg} setNotice={setNotice} setNoticeTone={setNoticeTone} />}
          {mode === "driver" && !view.startsWith("driver-") && view !== "settings" && <DriverLoads state={state} cfg={cfg} />}
        </main>
      </div>
      )}
      {unlocked && (
      <nav className={styles.bottomNav} aria-label="Mobile workspace">
        {tabsForMode(mode).map(([id, label]) => (
          <button key={id} type="button" aria-current={!moreOpen && view === id ? "page" : undefined} onClick={() => go(id)}>{label}</button>
        ))}
        {mode === "dispatcher" && <button type="button" aria-current={moreOpen ? "page" : undefined} aria-pressed={moreOpen} onClick={() => setMoreOpen(!moreOpen)}>More</button>}
      </nav>
      )}
      {unlocked && moreOpen && mode === "dispatcher" && (
        <div className={styles.moreSheet}>
          {DISPATCHER_MORE.map(([id, label]) => (
            <button key={id} type="button" className={styles.ghost} onClick={() => go(id)}>{label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function Dashboard({ state, setState, cfg }) {
  const widgets = state.widgets || {};
  const now = Date.parse("2026-12-26T14:00:00Z");
  const aged = { lt1: 0, mid: 0, gt4: 0 };
  state.loads.forEach((load) => {
    const hours = (now - Date.parse(load.createdAt)) / 3600000;
    if (hours < 1) aged.lt1 += 1;
    else if (hours <= 4) aged.mid += 1;
    else aged.gt4 += 1;
  });
  const [kg, setKg] = useState(4000);
  const liability = calculateLiability({ region: cfg.id, grossWeightKg: kg, cargoValue: 18000, currency: cfg.defaultCurrency });
  return (
    <>
      <h1>{cfg.label} operations dashboard</h1>
      <div className={styles.widgetBar}>
        {Object.keys(widgets).map((key) => (
          <button key={key} type="button" className={styles.chip} aria-pressed={widgets[key]} onClick={() => setState({ ...state, widgets: { ...widgets, [key]: !widgets[key] } })}>{({ agedOffers: "Active offers", fx: "FX", ratings: "Ratings", unrated: "Unrated", schedule: "Schedule", topCarriers: "Top carriers", liability: "Liability" })[key] || key}</button>
        ))}
      </div>
      <FuelSurchargeTracker cfg={cfg} />
      <div className={styles.grid}>
        {widgets.agedOffers && <article className={styles.card}><h2>Active offers</h2><p>&lt;1h: {aged.lt1}</p><p>1–4h: {aged.mid}</p><p>&gt;4h: {aged.gt4}</p></article>}
        {widgets.fx && <article className={styles.card}><h2>FX / units</h2><p>{cfg.currencies.join(" · ")}</p><p>{cfg.distanceUnits.join(" / ")} · {cfg.weightUnit} · {cfg.pallet.name}</p></article>}
        {widgets.ratings && <article className={styles.card}><h2>30-day ratings</h2>{Object.entries(state.ratings.d30).map(([star, n]) => <p key={star}>{star}★ · {n}</p>)}</article>}
        {widgets.unrated && <article className={styles.card}><h2>Unrated (120 days)</h2><p>{state.ratings.unrated} transactions waiting for a rating. Ratings stay editable for 72 hours.</p></article>}
        {widgets.schedule && <article className={styles.card}><h2>Loading / unloading</h2>{state.loads.slice(0, 3).map((load) => <p key={load.id}>{load.loadingDate}: {load.originCity} → {load.destCity}</p>)}</article>}
        {widgets.topCarriers && <article className={styles.card}><h2>Top carriers</h2>{state.carriers.map((c) => <p key={c.id}>{c.name} · trust {c.trustScore}</p>)}</article>}
        {widgets.liability && <article className={styles.card}><h2>{cfg.dgScheme} / liability</h2><label className={styles.field}>Gross weight kg<input type="number" value={kg} onChange={(e) => setKg(Number(e.target.value))} /></label><p>{liability.scheme}</p>{"liabilityEur" in liability && <p>{liability.liabilitySdr} SDR · {liability.liabilityEur} EUR · {liability.liabilityGbp} GBP</p>}{"payableUsd" in liability && <p>Payable {liability.payableUsd} USD on {liability.grossWeightLb} lb</p>}{"notes" in liability && liability.notes && <p className={styles.muted}>{liability.notes}</p>}</article>}
      </div>
    </>
  );
}

function Loads({ state, setState, cfg, filters, setFilters, selected, setSelectedId, setNotice, setNoticeTone, token }) {
  const [tab, setTab] = useState("search-1");
  const [tabs, setTabs] = useState(["search-1"]);
  const [watchOnly, setWatchOnly] = useState(false);
  const unit = state.settings.distanceUnit || cfg.defaultDistanceUnit;
  const rows = state.loads.filter((load) => {
    if (watchOnly && !load.watched) return false;
    if (filters.freightType && load.freightType !== filters.freightType && filters.freightType !== "FTL") return load.freightType === filters.freightType;
    if (filters.origin?.country && load.originCountry !== filters.origin.country) return false;
    if (filters.destination?.country && load.destCountry !== filters.destination.country) return false;
    if (filters.origin?.city && load.originCity !== filters.origin.city) return false;
    if (filters.destination?.city && load.destCity !== filters.destination.city) return false;
    if (filters.bodyType && load.bodyType !== filters.bodyType) return false;
    if (filters.vehicleSize && load.vehicleSize !== filters.vehicleSize) return false;
    if (filters.propulsion && load.propulsion !== filters.propulsion) return false;
    if (filters.adrClass && String(load.adrClass || "") !== String(filters.adrClass) && String(load.adrClass || "").split(".")[0] !== String(filters.adrClass).split(".")[0]) return false;
    if (filters.adr && !load.adr) return false;
    if (filters.weightT && load.weightT > filters.weightT + 8) return false;
    return true;
  });
  const active = rows.find((load) => load.id === selected?.id) || rows[0] || null;
  const matches = active ? rankCarriers(active, state.carriers) : [];
  const market = active ? suggestMarketRate({ region: cfg.id, distanceKm: active.distanceKm, vehicleSize: active.vehicleSize, propulsion: active.propulsion, bodyType: active.bodyType, equipment: active.equipment, adr: active.adr, adrClass: active.adrClass, reefer: String(active.bodyType).includes("reefer"), weightT: active.weightT, crossBorder: active.originCountry !== active.destCountry }) : null;
  const qualification = active ? evaluateCarrierQualification(active, state.carrierQualifications) : null;
  return (
    <div className={styles.split}>
      <section>
        <div className={styles.row}>
          {tabs.map((id) => <button key={id} className={styles.chip} aria-pressed={tab === id} onClick={() => setTab(id)}>{id}</button>)}
          <button className={styles.ghost} type="button" onClick={() => { const id = `search-${tabs.length + 1}`; setTabs([...tabs, id]); setTab(id); }}>Add +</button>
          <button className={styles.chip} aria-pressed={watchOnly} onClick={() => setWatchOnly(!watchOnly)}>Under negotiation & watched</button>
        </div>
        <div className={styles.filters}>
          <label className={styles.field}>Freight type<select value={filters.freightType || "FTL"} onChange={(e) => setFilters({ ...filters, freightType: e.target.value })}><option>FTL</option><option>LTL</option><option>Multifreight</option></select></label>
          <label className={styles.field}>Origin<input value={filters.origin?.postcode || ""} onChange={(e) => setFilters({ ...filters, origin: { ...(filters.origin || {}), postcode: e.target.value } })} /></label>
          <label className={styles.field}>Destination<input value={filters.destination?.postcode || ""} onChange={(e) => setFilters({ ...filters, destination: { ...(filters.destination || {}), postcode: e.target.value } })} /></label>
          <label className={styles.field}>Vehicle<select value={filters.vehicleSize || ""} onChange={(e) => setFilters({ ...filters, vehicleSize: e.target.value })}><option value="">Any</option>{cfg.vehicleSizes.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
          <label className={styles.field}>Body / equipment<select className={styles.catalogSelect} value={filters.bodyType || ""} onChange={(e) => setFilters({ ...filters, bodyType: e.target.value })}><option value="">Any</option>{catalogForRegion(cfg.id).filter((item) => item.kind === "body").map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
          <label className={styles.field}>Propulsion<select value={filters.propulsion || ""} onChange={(e) => setFilters({ ...filters, propulsion: e.target.value })}><option value="">Any</option>{PROPULSION_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label className={styles.field}>ADR / DG class<select value={filters.adrClass || ""} onChange={(e) => setFilters({ ...filters, adrClass: e.target.value, adr: Boolean(e.target.value) })}><option value="">Any</option>{ADR_CLASSES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label className={styles.field}>Min rating<input type="number" min="1" max="5" value={filters.ratingMin || 1} onChange={(e) => setFilters({ ...filters, ratingMin: Number(e.target.value) })} /></label>
        </div>
        <p className={styles.muted}>Exclude origin/destination, radius, cabotage, LDM/{cfg.spaceUnit}, L×W×H, loading way, temperature, cleaning/IDTF, equipment ({cfg.equipment.join(", ")}), customs ({cfg.customs.join(", ")}), securing and certificates ({cfg.certificates.join(", ")}) are stored on each saved search.</p>
        <div className={styles.cardList}>
          {rows.map((load) => (
            <button key={load.id} type="button" className={styles.loadCard} aria-pressed={active?.id === load.id} onClick={() => setSelectedId(load.id)}>
              <strong>{load.originCity} → {load.destCity}</strong>
              <span>{load.originCountry} {load.originPostcode} → {load.destCountry} {load.destPostcode}</span>
              <span>{formatMoney(load.price, load.currency, cfg.id)} · {load.vehicleSize} · {catalogLabel(load.bodyType)}</span>
              <span className={styles.row}>
                {getPropulsion(load.propulsion).green && <span className={styles.greenBadge}>{getPropulsion(load.propulsion).shortLabel}</span>}
                {load.co2SavedKg > 0 && <span className={styles.co2Pill}>CO₂ −{load.co2SavedKg} kg</span>}
                {(load.adrClass === "1" || String(load.adrClass || "").startsWith("1.") || load.adrClass === "7") && <span className={styles.highSecBadge}>High-security DG</span>}
              </span>
            </button>
          ))}
        </div>
        <table className={`${styles.table} ${styles.desktopOnly}`}>
          <thead><tr><th>Lane</th><th>Vehicle</th><th>Rate</th><th>Age</th></tr></thead>
          <tbody>
            {rows.map((load) => (
              <tr key={load.id} onClick={() => setSelectedId(load.id)} style={{ cursor: "pointer", background: active?.id === load.id ? "#eef4ff" : "transparent" }}>
                <td>{load.originCountry} {load.originPostcode} → {load.destCountry} {load.destPostcode}<br /><span className={styles.muted}>{load.originCity} → {load.destCity}</span></td>
                <td>{load.vehicleSize} · {catalogLabel(load.bodyType)} · {getPropulsion(load.propulsion).shortLabel} · {cfg.id === "us" ? `${Math.round((load.weightT || 0) * 2204.62)} lb` : `${load.weightT}${cfg.weightUnit}`}{load.adr ? ` · ${cfg.dgScheme} ${load.adrClass || ""}` : ""}</td>
                <td>{formatMoney(load.price, load.currency, cfg.id)}<br /><span className={styles.muted}>Base {formatMoney(load.baseRate || load.price, load.currency, cfg.id)} + FSC {formatMoney(load.fuelSurchargeAmount || 0, load.currency, cfg.id)}</span></td>
                <td>{load.allowCounterOffers ? "Negotiable" : "Fixed"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <aside className={styles.card}>
        {active && <>
          <h2>{active.id}</h2>
          <p>{active.originCity} → {active.destCity}</p>
          <p>{formatMoney(active.price, active.currency, cfg.id)} · AI fair {formatMoney(market.haulage, market.currency, cfg.id)}</p>
          <p className={styles.rateBreakdown}>Base haulage {formatMoney(active.baseRate || market.baseRate, active.currency, cfg.id)} + Fuel surcharge {formatMoney(active.fuelSurchargeAmount || market.fuelSurcharge, active.currency, cfg.id)} = All-in {formatMoney(active.allInRate || active.price, active.currency, cfg.id)}</p>
          {market.specialistSupplement.items.length > 0 && <p>Specialist Equipment / ADR Supplement range: {market.specialistSupplement.minTotal}–{market.specialistSupplement.maxTotal} {market.currency}. {market.specialistSupplement.explanation}</p>}
          {market.specialistSupplement.highSecurity && <p className={styles.highSecBadge}>Specialist High-Security / Bespoke Quote league</p>}
          {active.co2SavedKg > 0 && <p className={styles.co2Pill}>CO₂ saved {active.co2SavedKg} kg · {getPropulsion(active.propulsion).label}</p>}
          <p className={styles.muted}>{market.explanation}</p>
          <QualificationLock result={qualification} />
          <h3>AI carrier match</h3>
          {matches.map((c) => <p key={c.id}>{c.name} · {c.score} · {c.deadheadKm} km deadhead<br /><span className={styles.muted}>{c.explanation}</span></p>)}
          <AcceptLoadForm load={active} state={state} setState={setState} cfg={cfg} setNotice={setNotice} token={token} />
          <CounterOfferForm load={active} state={state} setState={setState} cfg={cfg} setNotice={setNotice} token={token} />
          <IncomingOffers load={active} state={state} setState={setState} cfg={cfg} setNotice={setNotice} />
          <ModerationActions targetType="load" targetId={active.id} ownerId={active.ownerId} token={token} setNotice={setNotice} />
        </>}
        {!active && <p>No loads match this search.</p>}
      </aside>
    </div>
  );
}

function CounterOfferForm({ load, state, setState, cfg, setNotice, token }) {
  const [price, setPrice] = useState(load.price);
  const [mode, setMode] = useState("haulage");
  const [note, setNote] = useState("");
  const [inclusions, setInclusions] = useState({ allInclusive: null });
  const qualification = evaluateCarrierQualification(load, state.carrierQualifications);
  const preset = specialistCounterOfferPreset(load);
  if (!load.allowCounterOffers) return <p>Counter-offers are disabled on this load.</p>;
  const preview = validateCounterOffer({ price: Number(price), currency: load.currency, priceMode: mode, trustScore: 80, validUntil: "2026-12-28T12:00:00Z", rateInclusions: inclusions.allInclusive == null ? undefined : inclusions }, load, { requireInclusions: false, qualifications: state.carrierQualifications });
  return (
    <form className={styles.card} onSubmit={async (e) => {
      e.preventDefault();
      if (!qualification.ok) { setNotice(qualification.reasons.map((reason) => reason.message).join(" ")); return; }
      const inclusionsCheck = validateRateInclusions(inclusions.allInclusive == null ? null : inclusions, load);
      if (!inclusionsCheck.ok) { setNotice(inclusionsCheck.error); return; }
      const offer = { id: `CO-${Date.now()}`, loadId: load.id, carrierId: "self", carrierName: "You", trustScore: 80, price: Number(price), currency: load.currency, priceMode: mode, note, validUntil: new Date(Date.now() + 6 * 3600000).toISOString(), status: "open", direction: "outgoing", region: cfg.id, rateInclusions: inclusionsCheck.inclusions, qualifications: state.carrierQualifications };
      const check = validateCounterOffer(offer, load, { qualifications: state.carrierQualifications, requireQualification: true });
      if (!check.ok) { setNotice(check.errors.join(" ")); return; }
      const remote = await api("counter-offer", { offer, load, region: cfg.id, carrierQualifications: state.carrierQualifications }, token);
      if (remote?.httpStatus === 402) { setNotice(remote.error || "Prepaid access is required before bidding."); return; }
      if (remote?.httpStatus === 403) { setNotice(remote.error || "Qualification required before bidding."); return; }
      if (remote?.httpStatus === 400) { setNotice(remote.error || "Rate inclusions declaration required."); return; }
      const thread = state.threads[0];
      setState({
        ...state,
        counterOffers: [offer, ...state.counterOffers],
        threads: state.threads.map((t) => t.id === thread.id ? { ...t, messages: [...t.messages, { id: `m-${Date.now()}`, from: "system", text: `Counter-offer ${offer.price} ${offer.currency} submitted. ${inclusionsCheck.summary}`, at: new Date().toISOString() }] } : t),
      });
      setNotice("Counter-offer submitted.");
    }}>
      <h3>Submit counter-offer</h3>
      <QualificationLock result={qualification} />
      <label className={styles.field}>Price / rate<input type="number" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
      <label className={styles.field}>Mode<select value={mode} onChange={(e) => setMode(e.target.value)}><option value="haulage">Total</option><option value="per-km">Per km</option><option value="per-mile">Per mile</option></select></label>
      <label className={styles.field}>Vehicle / DG note<input value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {(preset.specialistSupplement > 0 || preset.highSecurity) && (
        <button className={styles.ghost} type="button" onClick={() => setPrice(preset.price)}>{preset.label} · {preset.price} {preset.currency}</button>
      )}
      <RateInclusionsFields value={inclusions} onChange={setInclusions} load={load} />
      <p className={styles.muted}>{preview.rates.eurPerKm} €/km · {preview.rates.gbpPerMile} £/mile · {preview.rates.usdPerMile} $/mile vs AI {preview.market.ratePerDistance}. Basic mileage floor stays the regional minimum; specialist kit is a counter-offer range, not a locked price.</p>
      <button className={styles.primary} type="submit" disabled={!qualification.ok}>Send counter-offer</button>
    </form>
  );
}

function AcceptLoadForm({ load, state, setState, cfg, setNotice, token }) {
  const [inclusions, setInclusions] = useState({ allInclusive: null });
  const qualification = evaluateCarrierQualification(load, state.carrierQualifications);
  return (
    <form className={styles.card} onSubmit={async (e) => {
      e.preventDefault();
      if (!qualification.ok) { setNotice(qualification.reasons.map((reason) => reason.message).join(" ")); return; }
      const inclusionsCheck = validateRateInclusions(inclusions.allInclusive == null ? null : inclusions, load);
      if (!inclusionsCheck.ok) { setNotice(inclusionsCheck.error); return; }
      const remote = await api("accept-load", { load, acceptance: { rateInclusions: inclusionsCheck.inclusions, price: load.price, currency: load.currency }, carrierQualifications: state.carrierQualifications, region: cfg.id }, token);
      if (remote?.httpStatus === 402) { setNotice(remote.error || "Prepaid access is required before accepting a load."); return; }
      if (remote?.httpStatus === 403 || remote?.httpStatus === 400) { setNotice(remote.error); return; }
      const accepted = acceptLoad(load, { rateInclusions: inclusionsCheck.inclusions, qualifications: state.carrierQualifications, price: load.price, currency: load.currency });
      if (!accepted.ok) { setNotice(accepted.errors.join(" ")); return; }
      setState({
        ...state,
        orders: [{ ...accepted.order, direction: "received", documents: ["Rate confirmation"], localTz: cfg.id === "us" ? "America/Chicago" : "Europe/London", userTz: "Europe/London" }, ...state.orders],
        loads: state.loads.map((item) => item.id === load.id ? { ...item, status: "awarded" } : item),
      });
      setNotice(`Load accepted. ${accepted.order.inclusionsSummary}`);
    }}>
      <h3>Accept posted load</h3>
      <QualificationLock result={qualification} />
      <RateInclusionsFields value={inclusions} onChange={setInclusions} load={load} />
      <button className={styles.primary} type="submit" disabled={!qualification.ok}>Accept load</button>
    </form>
  );
}

function IncomingOffers({ load, state, setState, cfg, setNotice }) {
  const offers = state.counterOffers.filter((o) => o.loadId === load.id && o.status === "open" && o.direction !== "outgoing");
  const outgoing = state.counterOffers.filter((o) => o.loadId === load.id && o.status === "open" && o.direction === "outgoing");
  return (
    <div>
      {outgoing.map((offer) => <p key={offer.id} className={styles.muted}>Your counter-offer: {offer.price} {offer.currency} · {summarizeRateInclusions(offer.rateInclusions, load)} · valid until {offer.validUntil}</p>)}
      <h3>Incoming counter-offers</h3>
      {offers.map((offer) => {
        const check = validateCounterOffer(offer, load);
        return (
          <article key={offer.id} className={styles.card}>
            <p>{offer.carrierName} · trust {offer.trustScore}</p>
            <p>{formatMoney(offer.price, offer.currency, cfg.id)} · {check.deltaPct}% vs posted · AI {check.recommendation}</p>
            <p>{summarizeRateInclusions(offer.rateInclusions, load)}</p>
            <p className={styles.muted}>{check.rates.eurPerKm} €/km · {check.rates.gbpPerMile} £/mile · valid until {offer.validUntil}</p>
            <div className={styles.row}>
              <button className={styles.primary} type="button" onClick={() => {
                const result = acceptCounterOffer(load, offer, { qualifications: state.carrierQualifications });
                if (!result.ok) { setNotice(result.errors.join(" ")); return; }
                setState({
                  ...state,
                  orders: [{ ...result.order, direction: "received", carrierName: offer.carrierName, documents: ["Rate confirmation"], milestones: ["confirmed"], localTz: cfg.id === "us" ? "America/Chicago" : "Europe/London", userTz: "Europe/London" }, ...state.orders],
                  loads: state.loads.map((item) => item.id === load.id ? { ...item, status: "awarded" } : item),
                  counterOffers: state.counterOffers.map((o) => o.loadId === load.id ? { ...o, status: o.id === offer.id ? "accepted" : "declined" } : o),
                  threads: state.threads.map((t) => t.loadId === load.id ? { ...t, messages: [...t.messages, { id: `m-${Date.now()}`, from: "system", text: result.event.message, at: new Date().toISOString() }] } : t),
                });
                setNotice(result.event.message);
              }}>Accept</button>
              <button className={styles.ghost} type="button" onClick={() => {
                const nextPrice = Math.round(load.price);
                setState({
                  ...state,
                  counterOffers: state.counterOffers.map((o) => o.id === offer.id ? { ...o, status: "countered" } : o),
                  threads: state.threads.map((t) => t.loadId === load.id ? { ...t, messages: [...t.messages, { id: `m-${Date.now()}`, from: "you", text: `Counter back at ${nextPrice} ${load.currency}.`, at: new Date().toISOString() }] } : t),
                });
                setNotice(`Counter back sent at ${nextPrice} ${load.currency}.`);
              }}>Counter back</button>
              <button className={styles.danger} type="button" onClick={() => setState({ ...state, counterOffers: state.counterOffers.map((o) => o.id === offer.id ? { ...o, status: "declined" } : o) })}>Decline</button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function CreateFreight({ state, setState, cfg, setNotice, setNoticeTone, intakeDraft, token }) {
  const [unit, setUnit] = useState(state.settings.distanceUnit || cfg.defaultDistanceUnit);
  const [form, setForm] = useState({
    origin: cfg.id === "us" ? "Dallas" : cfg.id === "au" ? "Sydney" : cfg.id === "asia" ? "Singapore" : "Bassano del Grappa",
    destination: cfg.id === "us" ? "Chicago" : cfg.id === "au" ? "Melbourne" : cfg.id === "asia" ? "Kuala Lumpur" : "Warsaw",
    vehicleSize: cfg.vehicleSizes[0].id,
    bodyType: cfg.bodyTypes[0],
    propulsion: "diesel",
    adrClass: "",
    equipment: [],
    price: 0,
    currency: cfg.defaultCurrency,
    weightT: 12,
    negotiable: true,
    allowCounterOffers: true,
    publicExchange: true,
    paymentDays: 30,
    un: intakeDraft?.adr?.unNumber || "",
    template: "",
  });
  useEffect(() => {
    if (!intakeDraft) return;
    setForm((current) => ({
      ...current,
      origin: intakeDraft.stops?.[0]?.city || current.origin,
      destination: intakeDraft.stops?.at(-1)?.city || current.destination,
      vehicleSize: intakeDraft.vehicleSize || current.vehicleSize,
      bodyType: intakeDraft.bodyType || current.bodyType,
      propulsion: intakeDraft.propulsion || current.propulsion,
      adrClass: intakeDraft.adrClass || current.adrClass,
      price: intakeDraft.suggestedRate?.allInRate || intakeDraft.suggestedRate?.haulage || current.price,
      weightT: intakeDraft.loads?.[0]?.weightT || current.weightT,
      un: intakeDraft.adr?.unNumber || current.un,
      paymentDays: intakeDraft.paymentDeadlineDays || current.paymentDays,
      allowCounterOffers: intakeDraft.allowCounterOffers !== false,
    }));
  }, [intakeDraft]);
  const distanceKm = routeDistanceKm([{ city: form.origin }, { city: form.destination }]) || 0;
  const shownDistance = unit === "mi" ? round(kmToMiles(distanceKm), 1) : distanceKm;
  const adr = parseAdr(`${form.un} ${form.adrClass ? `class ${form.adrClass}` : ""}`);
  const market = suggestMarketRate({ region: cfg.id, distanceKm: distanceKm || 100, vehicleSize: form.vehicleSize, propulsion: form.propulsion, bodyType: form.bodyType, equipment: form.equipment, adr: adr.isAdr || Boolean(form.adrClass), adrClass: form.adrClass || adr.classId, weightT: form.weightT });
  const fsc = calculateFuelSurcharge({ region: cfg.id, vehicleSize: form.vehicleSize, propulsion: form.propulsion, distanceKm: distanceKm || 100, baseRate: Number(form.price) || market.baseRate, currency: form.currency });
  const guard = evaluatePostingGuard({ ...form, region: cfg.id, distanceKm, price: Number(form.price), adr: adr.isAdr, adrClass: form.adrClass || adr.classId }, state.settings);
  const adrCheck = verifyAdrCompliance(adr);
  return (
    <form className={styles.card} onSubmit={async (e) => {
      e.preventDefault();
      if (!Number(form.price)) {
        setNoticeTone("alert");
        setNotice("Enter a price before publishing. The AI suggested rate is shown above.");
        return;
      }
      const payload = { ...form, region: cfg.id, distanceKm, price: Number(form.price), settings: state.settings };
      const local = evaluatePostingGuard(payload, state.settings);
      if (local.blocked) {
        setNoticeTone("alert");
        setNotice(local.issues.map((i) => i.message).join(" "));
        return;
      }
      const remote = await api("post-load", payload, token);
      if (remote?.httpStatus === 402) {
        setNoticeTone("alert");
        setNotice(remote.error || "Prepaid access is required before posting a load.");
        return;
      }
      if (remote?.guard?.blocked) {
        setNoticeTone("alert");
        setNotice(remote.guard.issues.map((i) => i.message).join(" "));
        return;
      }
      const from = estimateRoute(form.origin, form.destination);
      const load = remote?.load || {
        id: `L-${Date.now()}`,
        region: cfg.id,
        originCity: from.origin?.city || form.origin,
        destCity: from.destination?.city || form.destination,
        originCountry: from.origin?.country || (cfg.id === "us" ? "US" : cfg.id === "au" ? "AU" : ""),
        destCountry: from.destination?.country || (cfg.id === "us" ? "US" : cfg.id === "au" ? "AU" : ""),
        originPostcode: from.origin?.postcode || "",
        destPostcode: from.destination?.postcode || "",
        vehicleSize: form.vehicleSize,
        bodyType: form.bodyType,
        propulsion: form.propulsion,
        equipment: form.equipment,
        weightT: Number(form.weightT),
        distanceKm,
        price: payload.price,
        baseRate: market.baseRate,
        fuelSurchargeAmount: fsc.surchargeTotal,
        fuelSurchargePct: fsc.fscPercent,
        co2SavedKg: fsc.co2SavedKg,
        allInRate: payload.price,
        currency: form.currency,
        adr: adr.isAdr || Boolean(form.adrClass),
        adrClass: form.adrClass || adr.classId,
        freightType: "FTL",
        negotiable: form.negotiable,
        allowCounterOffers: form.allowCounterOffers,
        publicExchange: form.publicExchange,
        createdAt: new Date().toISOString(),
        loadingDate: "2027-01-07",
        watched: false,
        status: "open",
      };
      setState({ ...state, loads: [load, ...state.loads] });
      setNoticeTone(local.flagged ? "alert" : "ok");
      setNotice(local.flagged ? "Load published with a rate/distance flag." : "Load published to the exchange.");
    }}>
      <h1>Create freight · {cfg.label}</h1>
      <div className={styles.row}>
        <button type="button" className={styles.chip} onClick={() => setForm({ ...form, template: "repeat-lane", price: market.allInRate })}>Use template</button>
        {cfg.distanceUnits.map((u) => <button key={u} type="button" className={styles.chip} aria-pressed={unit === u} onClick={() => { setUnit(u); setState({ ...state, settings: { ...state.settings, distanceUnit: u } }); }}>{u}</button>)}
      </div>
      <div className={styles.filters}>
        <label className={styles.field}>Origin<input value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} /></label>
        <label className={styles.field}>Destination<input value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} /></label>
        <label className={styles.field}>Vehicle<select value={form.vehicleSize} onChange={(e) => setForm({ ...form, vehicleSize: e.target.value })}>{cfg.vehicleSizes.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
        <label className={styles.field}>Body / trailer<select className={styles.catalogSelect} value={form.bodyType} onChange={(e) => setForm({ ...form, bodyType: e.target.value })}>{catalogForRegion(cfg.id).filter((item) => item.kind === "body").map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
        <label className={styles.field}>Propulsion<select value={form.propulsion} onChange={(e) => setForm({ ...form, propulsion: e.target.value })}>{PROPULSION_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label className={styles.field}>Equipment<select value={(form.equipment || [])[0] || ""} onChange={(e) => setForm({ ...form, equipment: e.target.value ? [e.target.value] : [] })}><option value="">None</option>{catalogForRegion(cfg.id).filter((item) => item.kind === "equipment").map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
        <label className={styles.field}>Price<input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} placeholder={String(market.allInRate)} /></label>
        <label className={styles.field}>Currency<select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>{cfg.currencies.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className={styles.field}>UN / DG<input value={form.un} onChange={(e) => setForm({ ...form, un: e.target.value })} placeholder={cfg.dgScheme} /></label>
        <label className={styles.field}>ADR / DG class<select value={form.adrClass} onChange={(e) => setForm({ ...form, adrClass: e.target.value })}><option value="">None</option>{ADR_CLASSES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label className={styles.field}>Payment days<input type="number" value={form.paymentDays} onChange={(e) => setForm({ ...form, paymentDays: Number(e.target.value) })} /></label>
      </div>
      <p>Route {shownDistance} {unit}. AI suggested all-in {formatMoney(market.allInRate, market.currency, cfg.id)} ({market.ratePerDistance}/{market.distanceUnit}). {guard.breakdown}. Live {guard.liveRate}.</p>
      <p className={styles.rateBreakdown}>Base haulage {formatMoney(market.baseRate, market.currency, cfg.id)} + Fuel surcharge {formatMoney(market.fuelSurcharge, market.currency, cfg.id)} = All-in {formatMoney(market.allInRate, market.currency, cfg.id)}</p>
      {getPropulsion(form.propulsion).green && <p className={styles.greenBadge}>{getPropulsion(form.propulsion).label} · Green Fleet floor +{Math.round((guard.greenFleetPremium || 0) * 100)}%</p>}
      {market.co2SavedKg > 0 && <p className={styles.co2Pill}>CO₂ saved {market.co2SavedKg} kg</p>}
      {market.specialistSupplement.items.length > 0 && <p>Specialist Equipment / ADR Supplement range: {market.specialistSupplement.minTotal}–{market.specialistSupplement.maxTotal} {market.currency}. {market.specialistSupplement.explanation}</p>}
      {(form.adrClass === "7" || String(form.adrClass).startsWith("1")) && <p className={styles.highSecBadge}>Specialist High-Security / Bespoke Quote league — Class 1 Explosives or Class 7 Radioactive</p>}
      {guard.issues.map((issue) => <p key={issue.code} className={styles.alert}>{issue.message}</p>)}
      {(adr.isAdr || form.adrClass) && adrCheck.prompts.map((p) => <p key={p} className={styles.alert}>{p}</p>)}
      <label className={styles.check}><input type="checkbox" checked={form.publicExchange} onChange={(e) => setForm({ ...form, publicExchange: e.target.checked })} /> Public exchange</label>
      <label className={styles.check}><input type="checkbox" checked={form.allowCounterOffers} onChange={(e) => setForm({ ...form, allowCounterOffers: e.target.checked })} /> Allow counter-offers</label>
      <label className={styles.check}><input type="checkbox" checked={form.negotiable} onChange={(e) => setForm({ ...form, negotiable: e.target.checked })} /> Negotiable</label>
      <p className={styles.muted}>SafePay / payment-protection badge, auto-reply, multi-stop windows, roundtrip, stackable loads and pallet exchange ({cfg.pallet.size}) are stored with the draft. {cfg.taxLabel}.</p>
      <button className={styles.primary} type="submit">Publish load</button>
    </form>
  );
}

function Vehicles({ state, setState, cfg }) {
  const [archive, setArchive] = useState(false);
  const [draft, setDraft] = useState({ vehicleSize: cfg.vehicleSizes[0].id, bodyType: cfg.bodyTypes[0], propulsion: "diesel", originCity: "", destCity: "", ratePerDistance: 1.4 });
  const rows = state.vehicleOffers.filter((v) => Boolean(v.archived) === archive);
  return (
    <section>
      <h1>Vehicle exchange</h1>
      <div className={styles.row}>
        <button className={styles.chip} aria-pressed={!archive} onClick={() => setArchive(false)}>Public capacity</button>
        <button className={styles.chip} aria-pressed={archive} onClick={() => setArchive(true)}>My vehicle offers / archive</button>
      </div>
      <form className={styles.card} onSubmit={(e) => {
        e.preventDefault();
        setState({ ...state, vehicleOffers: [{ id: `V-${Date.now()}`, region: cfg.id, ...draft, currency: cfg.defaultCurrency, archived: false, capacityT: 24, availableFrom: "2027-01-08" }, ...state.vehicleOffers] });
      }}>
        <h2>Add vehicle offer</h2>
        <div className={styles.filters}>
          <label className={styles.field}>Size<select value={draft.vehicleSize} onChange={(e) => setDraft({ ...draft, vehicleSize: e.target.value })}>{cfg.vehicleSizes.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
          <label className={styles.field}>Body / trailer<select value={draft.bodyType} onChange={(e) => setDraft({ ...draft, bodyType: e.target.value })}>{catalogForRegion(cfg.id).filter((item) => item.kind === "body").map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
          <label className={styles.field}>Propulsion<select value={draft.propulsion} onChange={(e) => setDraft({ ...draft, propulsion: e.target.value })}>{PROPULSION_TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          <label className={styles.field}>From<input value={draft.originCity} onChange={(e) => setDraft({ ...draft, originCity: e.target.value })} /></label>
          <label className={styles.field}>To<input value={draft.destCity} onChange={(e) => setDraft({ ...draft, destCity: e.target.value })} /></label>
          <label className={styles.field}>Rate / {cfg.defaultDistanceUnit}<input type="number" value={draft.ratePerDistance} onChange={(e) => setDraft({ ...draft, ratePerDistance: Number(e.target.value) })} /></label>
        </div>
        <button className={styles.primary} type="submit">Publish vehicle</button>
      </form>
      {rows.map((v) => <article key={v.id} className={styles.card}><strong>{v.vehicleSize}</strong> · {catalogLabel(v.bodyType)} · {getPropulsion(v.propulsion).shortLabel} · {v.originCity} → {v.destCity} · {v.ratePerDistance} {v.currency}<div className={styles.muted}>Backhaul matches: {rankBackhauls(v, state.loads).slice(0, 2).map((l) => l.id).join(", ")}</div></article>)}
    </section>
  );
}

function Orders({ state, setState, cfg, setNotice, setNoticeTone }) {
  const [tab, setTab] = useState("sent");
  const rows = state.orders.filter((o) => tab === "archive" ? o.status === "invoiced" || o.status === "delivered" : (o.direction || "sent") === tab);
  return (
    <section>
      <h1>Orders</h1>
      <div className={styles.row}>{["sent", "received", "archive"].map((id) => <button key={id} className={styles.chip} aria-pressed={tab === id} onClick={() => setTab(id)}>{id}</button>)}</div>
      {rows.map((order) => {
        const load = (state.loads || []).find((row) => row.id === order.loadId);
        const epod = (state.epods || []).find((row) => row.orderId === order.id || row.loadId === order.loadId);
        const invoice = (state.invoices || []).find((row) => row.orderId === order.id || row.loadId === order.loadId);
        return (
        <article key={order.id} className={styles.card}>
          <h2>{order.id}</h2>
          <p>{order.carrierName} · {order.status} · {formatMoney(order.price, order.currency, cfg.id)}</p>
          {order.vehicleReg && <p>{order.vehicleReg} · {order.driverName}</p>}
          {order.inclusionsSummary && <p>{order.inclusionsSummary}</p>}
          <p className={styles.muted}>Local {order.localTz} · user {order.userTz}</p>
          <p>Documents: {(order.documents || []).join(", ")}</p>
          <p>Milestones: {(order.milestones || []).join(" → ")}</p>
          {invoice && <p>Invoice {invoice.id} · {invoice.totals?.gross} {invoice.currency} · {invoice.sync?.status}</p>}
          <JobAssignmentForm state={state} setState={setState} order={order} load={load} setNotice={setNotice} setNoticeTone={setNoticeTone} />
          {epod && <EpodCertificate epod={epod} job={order} />}
          <DocumentCapture
            label="Scan CMR / POD"
            onCapture={(photo) => {
              setState({
                ...state,
                orders: state.orders.map((row) => row.id === order.id ? { ...row, documents: [...(row.documents || []).filter((d) => d !== "POD pending"), `${photo.filename} POD`] } : row),
                documents: [{ kind: "cmr-pod", filename: photo.filename, guidedFix: "Signed delivery note attached.", valid: true }, ...(state.documents || [])],
              });
            }}
          />
        </article>
        );
      })}
    </section>
  );
}

function Tracking({ state, setState, cfg }) {
  const [scope, setScope] = useState("all");
  const [mode, setMode] = useState("table");
  const rows = state.transports.filter((t) => scope === "all" || t.scope === scope);
  return (
    <section>
      <h1>Transports in realization</h1>
      <div className={styles.row}>
        {["supervised", "assigned", "all"].map((id) => <button key={id} className={styles.chip} aria-pressed={scope === id} onClick={() => setScope(id)}>{id}</button>)}
        <button className={styles.chip} aria-pressed={mode === "table"} onClick={() => setMode("table")}>Table</button>
        <button className={styles.chip} aria-pressed={mode === "map"} onClick={() => setMode("map")}>Map</button>
      </div>
      {mode === "map" ? <div className={styles.map}>{rows.map((t, i) => <span key={t.id} className={styles.pin} style={{ left: `${20 + i * 25}%`, top: `${30 + i * 10}%` }} title={t.vehicleReg} />)}</div>
        : <>
          <div className={styles.cardList}>
            {rows.map((t) => <article key={t.id} className={styles.card}><strong>{t.vehicleReg}</strong><p>{t.driver} · {t.status || t.nextOp}</p><p className={styles.muted}>ETA {t.eta} · {t.lat}, {t.lon}</p></article>)}
          </div>
          <table className={`${styles.table} ${styles.desktopOnly}`}><thead><tr><th>Vehicle</th><th>Driver</th><th>ETA</th><th>Next</th><th>Delay</th><th>GPS</th></tr></thead><tbody>{rows.map((t) => <tr key={t.id}><td>{t.vehicleReg}</td><td>{t.driver}</td><td>{t.eta}</td><td>{t.nextOp}</td><td>{t.delayMin} min {cfg.id === "us" ? "· ELD/HOS watch" : ""}</td><td>{t.lat}, {t.lon}</td></tr>)}</tbody></table>
        </>}
    </section>
  );
}

function Contractors({ state, setState, token }) {
  const [hideSuspended, setHideSuspended] = useState(true);
  const rows = state.contractors.filter((c) => !hideSuspended || !c.suspended);
  return (
    <section>
      <h1>Contractors, trust & fixed lanes</h1>
      <label><input type="checkbox" checked={hideSuspended} onChange={(e) => setHideSuspended(e.target.checked)} /> Hide suspended / blacklist</label>
      {rows.map((c) => <article key={c.id} className={styles.card}><h2>{c.name}</h2><p>Rating {c.rating} · tenure {c.tenureMonths} months · trust {c.trustScore} ({c.trust.band})</p><p className={styles.muted}>{c.trust.factors.join(" · ")}</p><p>{(c.certificates || []).join(", ")}</p><ModerationActions targetType="profile" targetId={c.id} ownerId={c.ownerId} token={token} setNotice={() => {}} /></article>)}
      <h2>Fixed lanes</h2>
      {state.lanes.map((lane) => <article key={lane.id} className={styles.card}>{lane.origin} → {lane.destination} · auto-accept {lane.autoAccept ? "on" : "off"} · max {lane.maxPrice} {lane.currency}</article>)}
      <button className={styles.ghost} type="button" onClick={() => setState({ ...state, contractors: state.contractors.map((c, i) => i === 0 ? { ...c, rating: Math.min(5, c.rating + 0.1) } : c) })}>Edit rating (72h window)</button>
    </section>
  );
}

function Messenger({ state, setState, cfg, selected, token }) {
  const thread = state.threads[0];
  const [text, setText] = useState("");
  const [lang, setLang] = useState(cfg.languages[0]);
  if (!thread) return <p>No conversations yet.</p>;
  return (
    <section className={styles.split}>
      <div className={styles.card}>
        <h1>Messenger · {thread.counterparty}</h1>
        {(thread.messages || []).map((m) => <p key={m.id}><strong>{m.from}:</strong> {m.text} <ModerationActions targetType="message" targetId={m.id} ownerId={m.senderId} token={token} setNotice={() => {}} /></p>)}
        <form onSubmit={async (e) => {
          e.preventDefault();
          const remote = await api("send-message", { threadId: thread.id, loadId: thread.loadId, text, region: cfg.id, counterparty: thread.counterparty }, token);
          const message = remote?.message || { id: `m-${Date.now()}`, from: "you", text, at: new Date().toISOString() };
          setState({ ...state, threads: state.threads.map((t) => t.id === thread.id ? { ...t, messages: [...(t.messages || []), message] } : t) });
          setText("");
        }}>
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
          <button className={styles.primary} type="submit">Send</button>
        </form>
      </div>
      <aside className={styles.card}>
        <h2>AI negotiation co-pilot</h2>
        <label className={styles.field}>Language<select value={lang} onChange={(e) => setLang(e.target.value)}>{cfg.languages.map((id) => <option key={id}>{id}</option>)}</select></label>
        <button className={styles.ghost} type="button" onClick={() => setText(draftNegotiationReply({ intent: "counter", amount: selected?.price, currency: selected?.currency, language: lang, loadRef: selected?.id }).text)}>Draft counter</button>
        <button className={styles.ghost} type="button" onClick={() => setText(draftNegotiationReply({ intent: "adr", language: lang, loadRef: selected?.id }).text)}>Ask compliance</button>
        <button className={styles.ghost} type="button" onClick={() => setText(translateText(thread.messages.at(-1)?.text || "", "en", lang).text)}>Translate last</button>
        {selected && <CounterOfferForm load={selected} state={state} setState={setState} cfg={cfg} setNotice={() => {}} token={token} />}
      </aside>
    </section>
  );
}

function Intake({ cfg, setNotice, setNoticeTone, setIntakeDraft, go }) {
  const [text, setText] = useState(cfg.id === "uk-eu" ? "Please collect 4t ADR UN3480 class 9 PG II lithium batteries, 13.6m curtainsider, IT 36061 to PL 03-044, load Jan 7, 30 days, SafePay." : cfg.laneHint);
  const [draft, setDraft] = useState(null);
  return (
    <section className={styles.card}>
      <h1>AI freight intake</h1>
      <p>Paste email, WhatsApp or PDF text. Parsing works without an API key.</p>
      <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} />
      <button className={styles.primary} type="button" onClick={async () => {
        const remote = await api("intake", { text, region: cfg.id });
        setDraft(remote?.stops ? remote : parseFreightIntake(text, cfg.id));
      }}>Extract draft</button>
      {draft && <>
        <pre className={styles.muted}>{JSON.stringify({ stops: draft.stops, loads: draft.loads, adr: draft.adr, rate: draft.suggestedRate?.haulage, compliance: draft.adrCompliance?.prompts }, null, 2)}</pre>
        <button className={styles.ghost} type="button" onClick={() => { setIntakeDraft(draft); setNoticeTone("ok"); setNotice("Draft copied into Create freight."); go("create-freight"); }}>Open in Create freight</button>
      </>}
    </section>
  );
}

function Compliance({ cfg, setState }) {
  const sample = cfg.id === "us"
    ? "FMCSA operating authority DOT 1234567 MC 987654 Certificate of insurance coverage USD 1000000 expiry 2027-03-01"
    : cfg.id === "au"
      ? "NHVR Chain of Responsibility pack ABN 51 824 753 556 tax invoice GST expiry 2027-01-10"
      : cfg.id === "asia"
        ? "IMDG dangerous goods declaration Bill of Lading holder: Gulf Port expiry 2027-02-01"
        : "OCP CMR liability policy number HS-OCP-20441 coverage EUR 250000 expiry 2027-01-15 insured: Nord Haul";
  const [text, setText] = useState(sample);
  const [result, setResult] = useState(null);
  return (
    <section className={styles.card}>
      <h1>Compliance OCR · {cfg.label}</h1>
      <DocumentCapture
        label="Scan certificate"
        onCapture={(photo) => {
          setText((current) => `${current}\nScan attached: ${photo.filename}`);
        }}
      />
      <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} />
      <button className={styles.primary} type="button" onClick={async () => {
        const remote = await api("compliance", { text, region: cfg.id });
        const parsed = remote?.kind ? remote : parseComplianceDocument(text, "", cfg.id);
        setResult(parsed);
        setState((prev) => ({ ...prev, documents: [parsed, ...(prev.documents || [])] }));
      }}>Parse document</button>
      {result && <><p className={result.valid ? styles.ok : styles.alert}>{result.guidedFix}</p><pre className={styles.muted}>{JSON.stringify(result, null, 2)}</pre></>}
    </section>
  );
}

function Settings({ state, setState, cfg, setNotice, setNoticeTone, token }) {
  const settings = state.settings;
  const prefs = normalizePushPrefs(state.notificationPrefs || DEFAULT_PUSH_PREFS);
  return (
    <section className={styles.card}>
      <h1>Exchange settings · {cfg.label}</h1>
      <div className={styles.filters}>
        <label className={styles.field}>Min miles<input type="number" value={settings.minDistanceMiles} onChange={(e) => setState({ ...state, settings: { ...settings, minDistanceMiles: Number(e.target.value) } })} /></label>
        <label className={styles.field}>Min km<input type="number" value={settings.minDistanceKm} onChange={(e) => setState({ ...state, settings: { ...settings, minDistanceKm: Number(e.target.value) } })} /></label>
        <label className={styles.field}>Enforce<select value={settings.enforceMode} onChange={(e) => setState({ ...state, settings: { ...settings, enforceMode: e.target.value } })}><option value="block">Block</option><option value="flag">Flag</option></select></label>
      </div>
      <h2>Rate floors</h2>
      {Object.entries(settings.rateFloors || {}).map(([size, floor]) => (
        <p key={size}>{size}: {floor.amountPerDistance} {floor.unit} basic haulage mileage floor</p>
      ))}
      <h2>Green Fleet floor premiums</h2>
      {Object.entries(settings.greenFleetPremiums || {}).map(([id, premium]) => (
        <p key={id}>{getPropulsion(id).label}: +{Math.round(Number(premium) * 100)}% above the diesel floor</p>
      ))}
      <h2>Carrier qualification profile · {cfg.label}</h2>
      <p className={styles.muted}>{complianceForRegion(cfg.id).hgv.label}. {complianceForRegion(cfg.id).international.label}. {complianceForRegion(cfg.id).adr.label}.</p>
      {[
        ["operator_licence", complianceForRegion(cfg.id).hgv.label],
        ["international_operator_licence", complianceForRegion(cfg.id).international.label],
        ["adr_class_1", complianceForRegion(cfg.id).adrClass1.label],
        ["adr_class_7", complianceForRegion(cfg.id).adrClass7.label],
      ].map(([key, label]) => (
        <label key={key} className={styles.check}>
          <input
            type="checkbox"
            checked={Boolean(state.carrierQualifications?.[key])}
            onChange={(e) => setState({
              ...state,
              carrierQualifications: normalizeQualifications({
                ...(state.carrierQualifications || {}),
                [key]: e.target.checked,
                van_only: key === "operator_licence" ? !e.target.checked : state.carrierQualifications?.van_only,
              }),
            })}
          />
          {label}
        </label>
      ))}
      <label className={styles.field}>Verified ADR / HAZMAT classes (2-6, 8, 9)
        <input
          value={(state.carrierQualifications?.adr_classes || []).join(", ")}
          onChange={(e) => setState({ ...state, carrierQualifications: normalizeQualifications({ ...(state.carrierQualifications || {}), adr_classes: e.target.value }) })}
        />
      </label>
      <h2>Notification preferences</h2>
      {[
        ["matchingLoads", "New matching loads"],
        ["counterOffers", "Incoming carrier counter-offers"],
        ["acceptedOffers", "Accepted counter-offers"],
        ["deliveryAlerts", "Delivery alerts"],
      ].map(([key, label]) => (
        <label key={key} className={styles.check}>
          <input
            type="checkbox"
            checked={Boolean(prefs[key])}
            onChange={(e) => setState({ ...state, notificationPrefs: { ...prefs, [key]: e.target.checked } })}
          />
          {label}
        </label>
      ))}
      <button
        className={styles.primary}
        type="button"
        onClick={async () => {
          const registration = await registerPushNotifications();
          if (!registration.token) {
            setNoticeTone?.("alert");
            setNotice?.(registration.permission === "denied" ? "Notifications permission was denied." : "Push registration is scaffolded until a device token is available.");
            return;
          }
          const platform = nativePlatform() === "ios" || nativePlatform() === "android" ? nativePlatform() : "web";
          const payload = await fetch("/api/exchange/push-register/", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...nativeFetchHeaders(token) },
            body: JSON.stringify({ token: registration.token, platform, prefs, region: cfg.id }),
          }).then((response) => response.json()).catch(() => ({ ok: false }));
          setNoticeTone?.(payload.ok ? "ok" : "alert");
          setNotice?.(payload.ok ? "Device registered for exchange alerts." : (payload.errors || ["Push registration failed."]).join(" "));
        }}
      >
        Enable push notifications
      </button>
      <p className={styles.muted}>Floors are enforced in Create freight and on `/api/exchange/post-load`. Workspace data is stored on the HaulSmart server for signed-in accounts.</p>
      <h2>Account</h2>
      <p><Link href="/privacy">Privacy policy</Link> · <Link href="/terms">User terms</Link> · <Link href="/delete-account">Delete account</Link></p>
    </section>
  );
}

function ModerationActions({ targetType, targetId, ownerId, token, setNotice }) {
  return (
    <span className={styles.row}>
      <button className={styles.ghost} type="button" onClick={async () => {
        const remote = await api("report", { targetType, targetId, reason: "user_report", details: `${targetType} reported from the exchange` }, token);
        setNotice?.(remote?.ok ? "Report sent to operations." : (remote?.error || "Report could not be sent."));
      }}>Report</button>
      {ownerId && (
        <button className={styles.ghost} type="button" onClick={async () => {
          const remote = await api("block", { blockedId: ownerId }, token);
          setNotice?.(remote?.ok ? "Account blocked." : (remote?.error || "Block could not be saved."));
        }}>Block</button>
      )}
    </span>
  );
}
