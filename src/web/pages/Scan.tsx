import { Link, useNavigate, useParams } from "react-router-dom";
import { api, fmtTime } from "../api.js";
import { Panel, Sev, State, useLoad } from "../ui.js";

export function ScanPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: s, error, loading, reload } = useLoad<any>(`/api/scans/${id}`, [], (d) => (["queued", "running"].includes(d.status) ? 1500 : null));
  if (loading || error || !s) return <State loading={loading} error={error}><></></State>;
  const cov = s.coverage;
  return (
    <>
      <div className="crumbs"><Link to="/projects">Projects</Link> / <Link to={`/projects/${s.projectId}`}>project</Link> / scan</div>
      <div className="head">
        <div>
          <h1>Scan <span className="mono" style={{ fontSize: 14 }}>{s.id}</span> <span className={`tag ${s.status === "completed" ? "ok" : s.status === "failed" ? "bad" : ""}`}>{s.status}</span></h1>
          <div className="sub">Started {fmtTime(s.startedAt)} · finished {fmtTime(s.finishedAt)} · requested by {s.requestedBy} · {s.browserVersion ?? "browser not yet recorded"} · scanner {s.scannerVersion}</div>
        </div>
        {["queued", "running"].includes(s.status) ? <button onClick={async () => { await api(`/api/scans/${s.id}/stop`, { method: "POST" }); reload(); }}>Stop scan</button> : null}
      </div>
      {s.error ? <div className="callout warn err" role="alert" style={{ marginBottom: 14 }}>{s.error}</div> : null}
      {["queued", "running"].includes(s.status) ? <div className="callout" role="status">Scan in progress. Pages visited so far: {s.pages.length}. This view refreshes automatically.</div> : null}
      <div style={{ display: "grid", gap: 14 }}>
        {cov ? (
          <div className="grid2">
            <Panel title="Coverage (what the scan actually did)">
              <dl className="kv">
                <dt>Pages visited</dt><dd>{cov.pagesVisited}</dd>
                <dt>Same-origin links checked</dt><dd>{cov.linksChecked}</dd>
                <dt>Viewports</dt><dd>{cov.viewportsTested.join(", ")}</dd>
                <dt>robots.txt</dt><dd>{cov.robotsTxt}</dd>
                <dt>External links</dt><dd>not checked (scope is the approved origin)</dd>
                <dt>Skipped</dt><dd>{cov.pagesSkipped.length ? <ul style={{ margin: 0, paddingLeft: 16 }}>{cov.pagesSkipped.slice(0, 8).map((p: any, i: number) => <li key={i}><span className="mono">{p.url}</span> <span className="note">{p.reason}</span></li>)}</ul> : "none"}</dd>
              </dl>
            </Panel>
            <Panel title="What this scan could not see">
              <ul style={{ margin: 0, paddingLeft: 16 }}>{s.limitations.map((l: string, i: number) => <li key={i} className="note" style={{ marginBottom: 3 }}>{l}</li>)}</ul>
            </Panel>
          </div>
        ) : null}
        <Panel title={`Pages (${s.pages.length})`} flush>
          <State loading={false} error={null} empty={s.pages.length === 0} emptyTitle="No pages recorded yet">
            <div className="tablewrap"><table>
              <thead><tr><th>Route</th><th className="num">Depth</th><th className="num">HTTP</th><th>Title</th><th className="num">Load ms</th><th>Visited</th></tr></thead>
              <tbody>{s.pages.map((p: any, i: number) => <tr key={i}><td className="mono">{p.route}{p.error ? <div className="err" style={{ fontSize: 12 }}>{p.error}</div> : null}</td><td className="num">{p.depth}</td><td className="num">{p.status ?? "–"}</td><td>{p.title ?? <span className="note">none</span>}</td><td className="num">{p.loadMs}</td><td className="note">{fmtTime(p.visitedAt)}</td></tr>)}</tbody>
            </table></div>
          </State>
        </Panel>
        <Panel title={`Issues with events from this scan (${s.issues.length})`} flush>
          <State loading={false} error={null} empty={s.issues.length === 0 && s.status === "completed"} emptyTitle="No findings" emptyText="The scan completed and recorded no findings within its coverage. That does not mean the application has no problems; see what the scan could not see.">
            <table>
              <thead><tr><th>Severity</th><th>Issue</th><th>Confidence</th><th className="num">Events</th></tr></thead>
              <tbody>{[...s.issues].sort((a: any, b: any) => ["critical", "high", "medium", "low", "info"].indexOf(a.severity) - ["critical", "high", "medium", "low", "info"].indexOf(b.severity)).map((i: any) => <tr key={i.id} onClick={() => nav(`/issues/${i.id}`)} style={{ cursor: "pointer" }}><td><Sev s={i.severity} /></td><td><Link to={`/issues/${i.id}`}><b>{i.shortId}</b> {i.title}</Link></td><td>{i.confidence}</td><td className="num">{i.eventCount}</td></tr>)}</tbody>
            </table>
          </State>
        </Panel>
      </div>
    </>
  );
}
