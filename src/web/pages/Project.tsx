import { useMemo, useState } from "react";
import { Link, NavLink, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { api, fmtTime, SEVERITIES, STATUSES } from "../api.js";
import { Basis, CopyBox, Panel, Sev, State, useLoad } from "../ui.js";

export function ProjectLayout() {
  const { id } = useParams();
  const { data: p, error, loading, reload } = useLoad<any>(`/api/projects/${id}`, [], (d) => (d.stats.lastScan && ["queued", "running"].includes(d.stats.lastScan.status) ? 2000 : null));
  if (loading || error || !p) return <State loading={loading} error={error}><></></State>;
  return (
    <>
      <div className="crumbs"><Link to="/projects">Projects</Link> / {p.name}</div>
      <div className="head">
        <div>
          <h1>{p.name} {p.targetKind === "test-fixture" ? <span className="tag warn" title="A deliberately defective test site, not a real application">test fixture</span> : null}</h1>
          <div className="sub"><span className="mono">{p.baseUrl}</span> · {p.environment} · scan authorisation confirmed by {p.authorisationConfirmedBy} on {fmtTime(p.authorisationConfirmedAt)}</div>
        </div>
      </div>
      <div className="tabs" role="tablist">
        <NavLink end to={`/projects/${id}`}>Overview</NavLink>
        <NavLink to={`/projects/${id}/issues`}>Issues <span className="note">{p.stats.openIssues}</span></NavLink>
        <NavLink to={`/projects/${id}/integrations`}>Integrations</NavLink>
        <NavLink to={`/projects/${id}/settings`}>Settings</NavLink>
      </div>
      <Routes>
        <Route index element={<Overview p={p} reload={reload} />} />
        <Route path="issues" element={<Issues id={id!} />} />
        <Route path="integrations" element={<Integrations p={p} />} />
        <Route path="settings" element={<Settings p={p} reload={reload} />} />
      </Routes>
    </>
  );
}

function Overview({ p, reload }: { p: any; reload: () => void }) {
  const nav = useNavigate();
  const { data: scans, loading, error, reload: reloadScans } = useLoad<any[]>(`/api/projects/${p.id}/scans`, [p.stats.lastScan?.status], (d) => (d.some((s) => ["queued", "running"].includes(s.status)) ? 2000 : null));
  const [err, setErr] = useState<string | null>(null);
  const running = scans?.some((s) => ["queued", "running"].includes(s.status));
  const cfg = p.scanConfig;
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div className="grid2">
        <Panel title="Scan" actions={<button className="primary" disabled={running} onClick={async () => { setErr(null); try { await api(`/api/projects/${p.id}/scans`, { method: "POST" }); reloadScans(); reload(); } catch (e) { setErr((e as Error).message); } }}>{running ? "Scan running…" : "Run scan"}</button>}>
          <dl className="kv">
            <dt>Scope</dt><dd className="mono">{new URL(p.baseUrl).origin} only</dd>
            <dt>Limits</dt><dd>{cfg.maxPages} pages · depth {cfg.maxDepth} · {cfg.requestTimeoutMs / 1000}s per request · {cfg.totalTimeoutMs / 1000}s total</dd>
            <dt>Viewports</dt><dd>{cfg.viewports.map((v: any) => `${v.name} ${v.width}×${v.height}`).join(", ")}</dd>
            <dt>Behaviour</dt><dd>GET only · no forms · no login · robots.txt {cfg.respectRobots ? "honoured" : "ignored"}</dd>
          </dl>
          {err ? <div className="err" role="alert" style={{ marginTop: 8 }}>{err}</div> : null}
        </Panel>
        <Panel title="Open issues by severity">
          {p.stats.totalIssues === 0 ? <div className="note">No issues recorded. Run a scan, or connect telemetry in Integrations.</div> : (
            <div>{SEVERITIES.map((s) => <div key={s} className="row" style={{ marginBottom: 4 }}><Sev s={s} /> <Link to={`/projects/${p.id}/issues?severity=${s}`}>{p.stats.bySeverity[s]}</Link></div>)}</div>
          )}
        </Panel>
      </div>
      <Panel title="Data sources" flush>
        <table>
          <thead><tr><th>Source</th><th>Status</th><th>What it can see</th></tr></thead>
          <tbody>
            <tr><td>Website scanner</td><td><span className="tag ok">built in</span></td><td>Public pages from a browser's point of view: console, network, accessibility, layout, performance. Not server code, databases or logs.</td></tr>
            <tr><td>Frontend SDK</td><td>{p.stats.sources.frontendSdk.connected ? <span className="tag ok">receiving · {p.stats.sources.frontendSdk.events} events · last {fmtTime(p.stats.sources.frontendSdk.lastEventAt)}</span> : <span className="tag">not connected</span>}</td><td>Uncaught errors, unhandled rejections and failed requests from real user browsers. <Link to={`/projects/${p.id}/integrations`}>Set up</Link></td></tr>
            <tr><td>OpenTelemetry</td><td>{p.stats.sources.opentelemetry.connected ? <span className="tag ok">receiving · {p.stats.sources.opentelemetry.events} error records · last {fmtTime(p.stats.sources.opentelemetry.lastEventAt)}</span> : <span className="tag">not connected</span>}</td><td>Error spans and error logs your services export (OTLP/HTTP JSON). <Link to={`/projects/${p.id}/integrations`}>Set up</Link></td></tr>
          </tbody>
        </table>
      </Panel>
      <Panel title="Scan history" flush>
        <State loading={loading} error={error} empty={scans?.length === 0} emptyTitle="No scans yet" emptyText="Run the first scan to collect real findings.">
          <table>
            <thead><tr><th>Scan</th><th>Status</th><th>Started</th><th>Finished</th><th className="num">Pages</th><th>Browser</th></tr></thead>
            <tbody>
              {scans?.map((s) => (
                <tr key={s.id} style={{ cursor: "pointer" }} onClick={() => nav(`/scans/${s.id}`)}>
                  <td><Link to={`/scans/${s.id}`} className="mono">{s.id}</Link></td>
                  <td><span className={`tag ${s.status === "completed" ? "ok" : s.status === "failed" ? "bad" : ""}`}>{s.status}</span>{s.error ? <div className="err" style={{ fontSize: 12 }}>{s.error}</div> : null}</td>
                  <td>{fmtTime(s.startedAt)}</td><td>{fmtTime(s.finishedAt)}</td>
                  <td className="num">{s.coverage?.pagesVisited ?? "–"}</td><td className="note">{s.browserVersion ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </State>
      </Panel>
    </div>
  );
}

function Issues({ id }: { id: string }) {
  const nav = useNavigate();
  const q0 = new URLSearchParams(window.location.search);
  const [status, setStatus] = useState(q0.get("status") ?? "");
  const [severity, setSeverity] = useState(q0.get("severity") ?? "");
  const [q, setQ] = useState("");
  const qs = useMemo(() => new URLSearchParams(Object.entries({ status, severity, q }).filter(([, v]) => v)).toString(), [status, severity, q]);
  const { data, error, loading } = useLoad<any[]>(`/api/projects/${id}/issues?${qs}`);
  const [cursor, setCursor] = useState(0);
  return (
    <>
      <div className="row" style={{ marginBottom: 10 }} onKeyDown={(e) => {
        const t = e.target as HTMLElement;
        if (t.tagName === "INPUT" || t.tagName === "SELECT") return;
        if (e.key === "j") setCursor((c) => Math.min(c + 1, (data?.length ?? 1) - 1));
        if (e.key === "k") setCursor((c) => Math.max(c - 1, 0));
        if (e.key === "Enter" && data?.[cursor]) nav(`/issues/${data[cursor].id}`);
      }} tabIndex={0} aria-label="Issue filters. Press j and k to move, Enter to open.">
        <input type="text" placeholder="Search title, id or route" aria-label="Search issues" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 260 }} />
        <select aria-label="Severity" value={severity} onChange={(e) => setSeverity(e.target.value)}><option value="">All severities</option>{SEVERITIES.map((s) => <option key={s}>{s}</option>)}</select>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <span className="note">{data ? `${data.length} issue(s)` : ""} · <kbd>j</kbd> <kbd>k</kbd> move · <kbd>Enter</kbd> open</span>
      </div>
      <Panel flush>
        <State loading={loading} error={error} empty={data?.length === 0} emptyTitle="No issues match" emptyText="Issues appear after a scan or when telemetry reports errors.">
          <div className="tablewrap">
            <table>
              <thead><tr><th>Severity</th><th>Issue</th><th>Category</th><th>Status</th><th>Confidence</th><th className="num">Events</th><th className="num">Routes</th><th>Last seen</th></tr></thead>
              <tbody>
                {data?.map((i, n) => (
                  <tr key={i.id} className={n === cursor ? "sel" : ""} onClick={() => nav(`/issues/${i.id}`)} style={{ cursor: "pointer" }}>
                    <td><Sev s={i.severity} /></td>
                    <td><Link to={`/issues/${i.id}`}><b>{i.shortId}</b> {i.title}</Link></td>
                    <td className="note">{i.category}</td><td>{i.status}</td><td>{i.confidence}</td>
                    <td className="num">{i.eventCount}</td><td className="num">{i.affectedRoutes.length}</td><td className="note">{fmtTime(i.lastSeenAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </State>
      </Panel>
    </>
  );
}

function Integrations({ p }: { p: any }) {
  const origin = window.location.origin;
  const [key, setKey] = useState<string | null>(null);
  const k = key ?? "rpk_YOUR_KEY";
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div className="callout">A public URL scan cannot see private server code, databases, internal APIs or server logs. Backend visibility needs the instrumentation below. ReproPack stores only what is listed here.</div>
      <Panel title="Ingest key" actions={<button onClick={async () => { if (!confirm("Rotate the ingest key? The old key stops working immediately.")) return; const r = await api(`/api/projects/${p.id}/rotate-ingest-key`, { method: "POST" }); setKey(r.ingestKey); }}>Rotate key</button>}>
        <div className="note">Current key starts with <code>{p.ingestKeyPrefix}</code>. Only a hash is stored, so the key cannot be shown again; rotate to get a new one.</div>
        {key ? <div style={{ marginTop: 8 }}><CopyBox text={key} /><div className="note">Shown once. Copy it now.</div></div> : null}
      </Panel>
      <Panel title={<>Frontend SDK {p.stats.sources.frontendSdk.connected ? <span className="tag ok">receiving</span> : <span className="tag">not connected</span>}</>}>
        <p style={{ marginTop: 0 }}>Records uncaught errors, unhandled promise rejections and failed fetch/XHR requests from real browsers. Accepted only from <code>{new URL(p.baseUrl).origin}</code>.</p>
        <CopyBox text={`<script src="${origin}/sdk/repropack.js" data-key="${k}" defer></script>`} />
        <dl className="kv" style={{ marginTop: 10 }}>
          <dt>Collected</dt><dd>Error name and message (secrets scrubbed, 300 chars), top 2 stack lines, page path without query or hash, request method + path + status, a random per-tab session id.</dd>
          <dt>Never collected</dt><dd>Cookies, tokens, headers, request or response bodies, form values, user ids.</dd>
          <dt>Opt-out</dt><dd><code>window.__REPROPACK_OPTOUT__ = true</code>, <code>localStorage["repropack-optout"] = "1"</code>, or Do Not Track.</dd>
          <dt>Limits</dt><dd>20 events per page view; 240 events per minute per project.</dd>
        </dl>
      </Panel>
      <Panel title={<>OpenTelemetry (OTLP/HTTP JSON) {p.stats.sources.opentelemetry.connected ? <span className="tag ok">receiving</span> : <span className="tag">not connected</span>}</>}>
        <p style={{ marginTop: 0 }}>Export error spans and error logs from your services. Only spans with error status (or HTTP 5xx) and log records at ERROR or above are stored, as an allowlist of fields. Protobuf is not supported; use the JSON exporter.</p>
        <CopyBox text={`OTEL_EXPORTER_OTLP_ENDPOINT=${origin}\nOTEL_EXPORTER_OTLP_PROTOCOL=http/json\nOTEL_EXPORTER_OTLP_HEADERS=x-repropack-key=${k}`} />
        <div className="note" style={{ marginTop: 8 }}>The endpoint receives <code>POST /v1/traces</code> and <code>POST /v1/logs</code>. Backend issues are linked to browser issues only when they share a trace id, or concern the same URL path within 120 seconds, and are labelled correlated, never causal.</div>
      </Panel>
    </div>
  );
}

function Settings({ p, reload }: { p: any; reload: () => void }) {
  const nav = useNavigate();
  const [cfg, setCfg] = useState({ maxPages: p.scanConfig.maxPages, maxDepth: p.scanConfig.maxDepth });
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div style={{ display: "grid", gap: 14, maxWidth: 640 }}>
      <Panel title="Scan limits">
        <div className="row">
          <label className="f">Max pages (1-25)<input type="number" min={1} max={25} value={cfg.maxPages} onChange={(e) => setCfg({ ...cfg, maxPages: Number(e.target.value) })} /></label>
          <label className="f">Depth (0-3)<input type="number" min={0} max={3} value={cfg.maxDepth} onChange={(e) => setCfg({ ...cfg, maxDepth: Number(e.target.value) })} /></label>
          <button style={{ alignSelf: "end" }} onClick={async () => { await api(`/api/projects/${p.id}`, { method: "PATCH", body: { scanConfig: { ...p.scanConfig, ...cfg } } }); setMsg("Saved."); reload(); }}>Save</button>
        </div>
        {msg ? <div className="note" role="status">{msg}</div> : null}
      </Panel>
      <Panel title="Data and retention">
        <p style={{ marginTop: 0 }} className="note">Evidence and events are kept for 30 days, then deleted automatically. Deleting the project removes its scans, events, evidence files, issues and reports immediately.</p>
        <button className="danger" onClick={async () => { if (!confirm(`Delete "${p.name}" and all of its data? This cannot be undone.`)) return; await api(`/api/projects/${p.id}`, { method: "DELETE" }); nav("/projects"); }}>Delete project and all evidence</button>
      </Panel>
      <Basis b="observed" />
    </div>
  );
}
