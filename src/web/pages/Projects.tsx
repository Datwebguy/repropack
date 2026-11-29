import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, fmtTime, SEVERITIES } from "../api.js";
import { Panel, State, useLoad } from "../ui.js";

export function Projects() {
  const { data, error, loading, reload } = useLoad<any[]>("/api/projects");
  const [creating, setCreating] = useState(false);
  return (
    <>
      <div className="head">
        <div>
          <h1>Projects</h1>
          <div className="sub">Each project is one application you own or are authorised to test.</div>
        </div>
        <button className="primary" onClick={() => setCreating((v) => !v)}>{creating ? "Close" : "New project"}</button>
      </div>
      {creating ? <NewProject onDone={() => { setCreating(false); void reload(); }} /> : null}
      <Panel flush>
        <State loading={loading} error={error} empty={data?.length === 0} emptyTitle="No projects yet" emptyText="Create a project with an application URL you are authorised to scan.">
          <div className="tablewrap">
            <table>
              <thead><tr><th>Project</th><th>Target</th><th>Environment</th><th>Last scan</th><th className="num">Open issues</th><th>By severity</th><th>Sources</th></tr></thead>
              <tbody>
                {data?.map((p) => (
                  <tr key={p.id}>
                    <td><Link to={`/projects/${p.id}`}><b>{p.name}</b></Link>{p.targetKind === "test-fixture" ? <> <span className="tag warn" title="A deliberately defective test site, not a real application">test fixture</span></> : null}</td>
                    <td className="mono">{p.baseUrl}</td>
                    <td>{p.environment}</td>
                    <td>{p.stats.lastScan ? <>{p.stats.lastScan.status} <span className="note">{fmtTime(p.stats.lastScan.finishedAt)}</span></> : <span className="note">never scanned</span>}</td>
                    <td className="num">{p.stats.openIssues}</td>
                    <td>{SEVERITIES.filter((s) => p.stats.bySeverity[s]).map((s) => <span key={s} className="sevcount"><i style={{ background: `var(--${s})` }} />{p.stats.bySeverity[s]} {s}</span>)}</td>
                    <td className="note">scanner{p.stats.sources.frontendSdk.connected ? ", SDK" : ""}{p.stats.sources.opentelemetry.connected ? ", OTel" : ""}</td>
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

function NewProject({ onDone }: { onDone: () => void }) {
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", baseUrl: "", environment: "production", authorised: false, maxPages: 10, maxDepth: 2 });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ id: string; key: string } | null>(null);
  if (created)
    return (
      <Panel title="Project created">
        <p>Your frontend ingest key is shown <b>once</b>. ReproPack stores only its hash. Copy it now if you plan to install the SDK or send OpenTelemetry data.</p>
        <pre className="code">{created.key}</pre>
        <div className="row" style={{ marginTop: 10 }}><button className="primary" onClick={() => { onDone(); nav(`/projects/${created.id}`); }}>Open project</button></div>
      </Panel>
    );
  return (
    <Panel title="New project">
      <form onSubmit={async (e) => {
        e.preventDefault(); setErr(null); setBusy(true);
        try {
          const r = await api("/api/projects", { method: "POST", body: { name: f.name, baseUrl: f.baseUrl, environment: f.environment, authorisationConfirmed: f.authorised, scanConfig: { maxPages: f.maxPages, maxDepth: f.maxDepth } } });
          setCreated({ id: r.project.id, key: r.ingestKey });
        } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
      }} style={{ display: "grid", gap: 12, maxWidth: 560 }}>
        <label className="f">Name<input type="text" required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="f">Application URL<input type="url" required placeholder="https://www.example.com" value={f.baseUrl} onChange={(e) => setF({ ...f, baseUrl: e.target.value })} /></label>
        <div className="grid3">
          <label className="f">Environment<input type="text" value={f.environment} onChange={(e) => setF({ ...f, environment: e.target.value })} /></label>
          <label className="f">Max pages (1-25)<input type="number" min={1} max={25} value={f.maxPages} onChange={(e) => setF({ ...f, maxPages: Number(e.target.value) })} /></label>
          <label className="f">Crawl depth (0-3)<input type="number" min={0} max={3} value={f.maxDepth} onChange={(e) => setF({ ...f, maxDepth: Number(e.target.value) })} /></label>
        </div>
        <div className="callout">
          <b>What a scan does.</b> Opens up to {f.maxPages} same-origin pages in headless Chromium (GET only), records console errors, failed requests, broken links and images, runs axe-core accessibility checks, measures page performance and checks for horizontal overflow at three viewport widths. It never submits forms, never logs in, blocks state-changing requests, skips logout/delete/payment-style routes, honours robots.txt and refuses private or internal addresses. It cannot see server code, databases or server logs.
        </div>
        <label className="row" style={{ alignItems: "flex-start" }}>
          <input type="checkbox" checked={f.authorised} onChange={(e) => setF({ ...f, authorised: e.target.checked })} style={{ marginTop: 3 }} />
          <span>I own this application or have explicit permission to test it. My confirmation is recorded with this project.</span>
        </label>
        {err ? <div className="err" role="alert">{err}</div> : null}
        <div className="row"><button className="primary" disabled={busy || !f.authorised}>{busy ? "Creating…" : "Create project"}</button></div>
      </form>
    </Panel>
  );
}
