import { useEffect, useState } from "react";
import styles from "@/styles/pages/exchange.module.css";
import MemberDiscountCard from "@/components/billing/MemberDiscountCard.js";
import { API_SCOPES } from "@/lib/ops/apiKeys.js";
import { DEBBIE_ACCOUNTS, TMS_WIZARD, WEBHOOK_EVENTS } from "@/lib/ops/webhooks.js";

async function ops(action, body) {
  const response = await fetch(`/api/ops/${action}/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  return response.json();
}

export default function IntegrationsPanel({ setNotice, setNoticeTone }) {
  const [keys, setKeys] = useState([]);
  const [rawKey, setRawKey] = useState("");
  const [scopes, setScopes] = useState([...API_SCOPES]);
  const [webhooks, setWebhooks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [url, setUrl] = useState("https://tmswizard.cloud/hooks/haulsmart");
  const [secretOnce, setSecretOnce] = useState("");

  async function refresh() {
    const keyData = await ops("keys");
    const hookData = await ops("webhooks");
    setKeys(keyData.keys || []);
    setWebhooks(hookData.webhooks || []);
    setLogs(hookData.logs || []);
  }

  useEffect(() => { refresh(); }, []);

  return (
    <section>
      <h1>Integrations & API</h1>
      <p className={styles.muted}>Create scoped keys, manage HMAC webhooks, and connect TMS Wizard or Debbie Accounts. Keys are stored as a hash; the raw secret is shown once.</p>
      <MemberDiscountCard />

      <article className={styles.card}>
        <h2>TMS Wizard 1-click connector</h2>
        <p>Pre-configured sync with <a href={TMS_WIZARD.url}>{TMS_WIZARD.url}</a>.</p>
        <pre className={styles.docsSnippet}>{JSON.stringify(TMS_WIZARD.mapping, null, 2)}</pre>
        <button className={styles.primary} type="button" onClick={async () => {
          const created = await ops("webhooks-create", {
            url: `${TMS_WIZARD.url}${TMS_WIZARD.webhookPath}`,
            description: "TMS Wizard",
            connector: "tms-wizard",
            events: WEBHOOK_EVENTS,
          });
          if (created.webhook) {
            setSecretOnce(created.webhook.secret);
            setNoticeTone("ok");
            setNotice("TMS Wizard webhook connected.");
            refresh();
          } else {
            setNoticeTone("alert");
            setNotice(created.error || "Could not connect TMS Wizard.");
          }
        }}>Connect TMS Wizard</button>
      </article>

      <article className={styles.card}>
        <h2>Debbie Accounts connector</h2>
        <p>Push POD-ready invoices to <a href={DEBBIE_ACCOUNTS.url}>{DEBBIE_ACCOUNTS.url}</a> with POST /api/v1/accounting/invoices/[id]/sync and target debbie.</p>
        <p className={styles.muted}>CSV and JSON export: `GET /api/v1/accounting/invoices?format=csv`.</p>
      </article>

      <form className={styles.card} onSubmit={async (event) => {
        event.preventDefault();
        const created = await ops("keys-create", { name: "Workspace key", scopes });
        if (created.raw) {
          setRawKey(created.raw);
          setNoticeTone("ok");
          setNotice("API key created. Copy it now — it will not be shown again.");
          refresh();
        }
      }}>
        <h2>API keys</h2>
        {API_SCOPES.map((scope) => (
          <label key={scope} className={styles.check}>
            <input type="checkbox" checked={scopes.includes(scope)} onChange={(e) => setScopes(e.target.checked ? [...scopes, scope] : scopes.filter((item) => item !== scope))} />
            {scope}
          </label>
        ))}
        <button className={styles.primary} type="submit">Generate API key</button>
        {rawKey && <p className={styles.ok}>Raw key (shown once): <code>{rawKey}</code></p>}
        {keys.map((key) => (
          <p key={key.id}>
            {key.name} · {key.prefix}… · {key.scopes.join(", ")} · {key.active ? "active" : "revoked"}
            {key.active && <button className={styles.danger} type="button" onClick={async () => { await ops("keys-revoke", { id: key.id }); refresh(); }}>Revoke</button>}
          </p>
        ))}
      </form>

      <form className={styles.card} onSubmit={async (event) => {
        event.preventDefault();
        const created = await ops("webhooks-create", { url, events: WEBHOOK_EVENTS, description: "External TMS" });
        if (created.webhook) {
          setSecretOnce(created.webhook.secret);
          refresh();
        } else {
          setNoticeTone("alert");
          setNotice(created.error);
        }
      }}>
        <h2>Outbound webhooks</h2>
        <p className={styles.muted}>HMAC-SHA256 signed events: {WEBHOOK_EVENTS.join(", ")}</p>
        <label className={styles.field}>Endpoint URL<input value={url} onChange={(e) => setUrl(e.target.value)} /></label>
        <button className={styles.primary} type="submit">Add endpoint</button>
        {secretOnce && <p className={styles.ok}>Signing secret (shown once): <code>{secretOnce}</code></p>}
        {webhooks.map((hook) => (
          <p key={hook.id}>
            {hook.description || hook.connector} · {hook.url}
            <button className={styles.ghost} type="button" onClick={async () => { const result = await ops("webhooks-test", { id: hook.id }); setNoticeTone(result.ok ? "ok" : "alert"); setNotice(result.ok ? "Test ping signed and logged." : result.error); refresh(); }}>Test ping</button>
            <button className={styles.danger} type="button" onClick={async () => { await ops("webhooks-delete", { id: hook.id }); refresh(); }}>Remove</button>
          </p>
        ))}
        <h3>Delivery log</h3>
        {logs.slice(0, 8).map((row) => <p key={row.id} className={styles.muted}>{row.at} · {row.eventType} · {row.status} · {row.url}</p>)}
      </form>

      <article className={styles.card}>
        <h2>Open API docs</h2>
        <pre className={styles.docsSnippet}>{`GET  /api/v1/tms/loads
POST /api/v1/tms/loads
GET  /api/v1/tms/fleet
POST /api/v1/tms/assignments
POST /api/v1/tms/milestones
GET  /api/v1/tms/epod
GET  /api/v1/accounting/invoices
GET  /api/v1/accounting/invoices/[id]
POST /api/v1/accounting/invoices/[id]/sync
Authorization: Bearer hs_live_…`}</pre>
      </article>
    </section>
  );
}
