import styles from "@/styles/pages/exchange.module.css";
import { routeNeedsFerryHighlight } from "@/lib/exchange/rateInclusions.js";

export default function RateInclusionsFields({ value, onChange, load }) {
  const ferryHighlight = routeNeedsFerryHighlight(load);
  const inclusions = value || { allInclusive: null };
  return (
    <fieldset className={styles.inclusions}>
      <legend>Rate inclusions declaration (required)</legend>
      <label className={styles.check}>
        <input
          type="radio"
          name="allInclusive"
          checked={inclusions.allInclusive === true}
          onChange={() => onChange({
            allInclusive: true,
            tollsIncluded: true,
            ferriesIncluded: true,
            customsPortIncluded: true,
            waitingTimeIncluded: true,
            inclusionsNote: inclusions.inclusionsNote || "",
            declared: true,
          })}
        />
        All-inclusive — covers all road tolls, bridges/tunnels, congestion/LEZ, and ferries/sea crossings
      </label>
      <label className={styles.check}>
        <input
          type="radio"
          name="allInclusive"
          checked={inclusions.allInclusive === false}
          onChange={() => onChange({
            allInclusive: false,
            tollsIncluded: Boolean(inclusions.tollsIncluded),
            ferriesIncluded: Boolean(inclusions.ferriesIncluded),
            customsPortIncluded: Boolean(inclusions.customsPortIncluded),
            waitingTimeIncluded: Boolean(inclusions.waitingTimeIncluded),
            inclusionsNote: inclusions.inclusionsNote || "",
            declared: true,
          })}
        />
        Itemised — declare each inclusion below
      </label>
      {inclusions.allInclusive === false && (
        <div className={styles.filters}>
          <label className={styles.check}><input type="checkbox" checked={Boolean(inclusions.tollsIncluded)} onChange={(e) => onChange({ ...inclusions, tollsIncluded: e.target.checked, declared: true })} /> Road tolls, bridges, tunnels, MAUT/LEZ</label>
          <label className={`${styles.check} ${ferryHighlight ? styles.ferryAlert : ""}`}>
            <input type="checkbox" checked={Boolean(inclusions.ferriesIncluded)} onChange={(e) => onChange({ ...inclusions, ferriesIncluded: e.target.checked, declared: true })} />
            Ferries, Channel Tunnel / LeShuttle, Ro-Ro / sea crossings
            {ferryHighlight ? " · highlighted for this cross-sea / island / international lane" : ""}
          </label>
          <label className={styles.check}><input type="checkbox" checked={Boolean(inclusions.customsPortIncluded)} onChange={(e) => onChange({ ...inclusions, customsPortIncluded: e.target.checked, declared: true })} /> Customs clearance / port / terminal fees</label>
          <label className={styles.check}><input type="checkbox" checked={Boolean(inclusions.waitingTimeIncluded)} onChange={(e) => onChange({ ...inclusions, waitingTimeIncluded: e.target.checked, declared: true })} /> Waiting time / demurrage terms</label>
          <label className={styles.field}>Excluded items billed at cost
            <input value={inclusions.inclusionsNote || ""} onChange={(e) => onChange({ ...inclusions, inclusionsNote: e.target.value, declared: true })} />
          </label>
        </div>
      )}
    </fieldset>
  );
}
