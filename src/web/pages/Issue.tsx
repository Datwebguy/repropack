import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, fmtTime, STATUSES } from "../api.js";
import { Basis, Panel, Sev, State, useLoad } from "../ui.js";

const sourceLabel: Record<string, string> = { scanner: "Scanner (Playwright)", "frontend-sdk": "Frontend SDK", "otlp-trace": "OpenTelemetry trace", "otlp-log": "OpenTelemetry log" };

export function IssuePage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, error, loading, reload } = useLoad<any>(`/api/issues/${id}`);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  if (loading || error || !data) return <State loading={loading} error={error}><></></State>;
  const { issue: i, events, evidence, related, reports } = data;
  const shots = evidence.filter((e: any) => e.kind === "screenshot");
  const others = evidence.filter((e: any) => e.kind !== "screenshot");
  const uniqueShots = shots.filter((e: any, n: number) => shots.findIndex((x: any) => x.storageRef === e.storageRef) === n);
  return (
    <>
      <div className="crumbs"><Link to="/projects">Projects</Link> / <Link to={`/projects/${i.projectId}/issues`}>issues</Link> / {i.shortId}</div>
      <div className="head">
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ marginBottom: 4 }}><Sev s={i.severity} /><span className="tag" title="Confidence is separate from severity: how well the evidence supports the finding">confidence: {i.confidence}</span><Basis b={i.verification} /><span className="note">{i.shortId} · {i.category}</span></div>
          <h1 style={{ overflowWrap: "anywhere" }}>{i.title}</h1>
          <div className="sub">First seen {fmtTime(i.firstSeenAt)} · last seen {fmtTime(i.lastSeenAt)} · {i.eventCount} source event(s)</div>
        </div>
        <div className="row">
          <select aria-label="Status" value={i.status} onChange={async (e) => { await api(`/api/issues/${i.id}`, { method: "PATCH", body: { status: e.target.value } }); reload(); }}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          <button className="primary" disabled={busy} onClick={async () => { setBusy(true); setErr(null); try { const r = await api(`/api/issues/${i.id}/reports`, { method: "POST" }); nav(`/reports/${r.id}`); } catch (e) { setErr((e as Error).message); setBusy(false); } }}>{busy ? "Generating…" : "Generate report"}</button>
        </div>
      </div>
      {err ? <div className="callout warn err" role="alert" style={{ marginBottom: 12 }}>{err}</div> : null}
      <div className="grid2" style={{ alignItems: "start" }}>
        <div style={{ display: "grid", gap: 14 }}>
          <Panel title={<>What happened <Basis b="observed" /></>}>
            <dl className="kv">
              <dt>Observed</dt><dd>{i.observedBehaviour}</dd>
              <dt>Expected</dt><dd>{i.expectedBehaviour ?? <span className="note">Not established</span>}</dd>
              <dt>Affected routes</dt><dd className="mono">{i.affectedRoutes.join(", ")}</dd>
              <dt>Users affected</dt><dd>{i.affectedUserCount === null ? <span className="note">Not measured</span> : i.affectedUserCount}</dd>
              <dt>Sessions</dt><dd>{i.affectedSessionCount === null ? <span className="note">Not measured (no SDK events)</span> : `${i.affectedSessionCount} anonymous SDK session(s)`}</dd>
              <dt>Owner</dt><dd><input type="text" aria-label="Owner" defaultValue={i.owner ?? ""} placeholder="unassigned" onBlur={async (e) => { if ((e.target.value || null) !== i.owner) { await api(`/api/issues/${i.id}`, { method: "PATCH", body: { owner: e.target.value || null } }); reload(); } }} /></dd>
            </dl>
          </Panel>
          <Panel title="Reproduction">
            {i.reproductionSteps.length ? <><div className="note" style={{ marginBottom: 6 }}>Derived from what the scanner actually did; not user-reported.</div><ol style={{ margin: 0, paddingLeft: 18 }}>{i.reproductionSteps.map((s: string, n: number) => <li key={n}>{s}</li>)}</ol></> : <div className="note">Not captured. Reproduction needs the user actions before the event, which are not collected.</div>}
          </Panel>
          <Panel title={<>Why this severity and confidence</>}>
            <h3>Severity <Basis b="inferred" /></h3>
            <ul style={{ margin: "4px 0 10px", paddingLeft: 16 }}>{i.severityFactors.map((f: any, n: number) => <li key={n}>{f.effect}</li>)}</ul>
            <h3>Confidence</h3>
            <ul style={{ margin: "4px 0 10px", paddingLeft: 16 }}>{i.confidenceFactors.map((f: string, n: number) => <li key={n}>{f}</li>)}</ul>
            <h3>Grouping</h3>
            <div className="note">{i.groupingReason}</div>
          </Panel>
        </div>
        <div style={{ display: "grid", gap: 14 }}>
          <Panel title={<>Missing information <Basis b="unknown" /></>}><ul style={{ margin: 0, paddingLeft: 16 }}>{i.missingInformation.map((m: string, n: number) => <li key={n}>{m}</li>)}</ul></Panel>
          <Panel title={<>Suggested investigation <Basis b="suggested" /></>}><ul style={{ margin: 0, paddingLeft: 16 }}>{i.suggestions.map((m: string, n: number) => <li key={n}>{m}</li>)}</ul></Panel>
          <Panel title={<>Related findings <Basis b="correlated" /></>}>
            {related.length === 0 ? <div className="note">None linked. Links are created only from shared trace ids or the same URL path within 120 s across different sources.</div> : related.map((r: any) => <div key={r.id} style={{ marginBottom: 6 }}><Sev s={r.severity} /> <Link to={`/issues/${r.id}`}>{r.shortId} {r.title}</Link><div className="note">{r.reason}</div></div>)}
          </Panel>
          <Panel title="Reports">{reports.length === 0 ? <div className="note">No report generated yet.</div> : reports.map((r: any) => <div key={r.id}><Link to={`/reports/${r.id}`}>Report generated {fmtTime(r.generatedAt)}</Link></div>)}</Panel>
        </div>
      </div>
      <div style={{ display: "grid", gap: 14, marginTop: 14 }}>
        <Panel title={`Evidence (${evidence.length})`}>
          {evidence.length === 0 ? <div className="note">No evidence is attached to this issue.</div> : null}
          {uniqueShots.map((e: any) => (
            <div className="evi" key={e.id}>
              <header><span className="tag">screenshot</span><span className="mono">{e.id}</span><span className="note">{sourceLabel[e.source]} · {e.method} · {fmtTime(e.capturedAt)} · sha256 {e.sha256?.slice(0, 12)}…</span></header>
              <div><a href={`/api/evidence/${e.id}/file`} target="_blank" rel="noreferrer"><img className="shot" src={`/api/evidence/${e.id}/file`} alt={`${e.title} at ${e.url ?? "page"}`} loading="lazy" style={{ maxHeight: 320 }} /></a></div>
            </div>
          ))}
          {others.map((e: any) => (
            <div className="evi" key={e.id}>
              <header><span className="tag">{e.kind}</span><span className="mono">{e.id}</span><b>{e.title}</b><span className="note">{sourceLabel[e.source]} · {e.method} · {fmtTime(e.capturedAt)} · redaction: {e.redactionState}</span></header>
              <div><pre className="code">{JSON.stringify(e.data, null, 2)}</pre></div>
            </div>
          ))}
        </Panel>
        <Panel title={`Source events (${events.length})`} flush actions={events.length > 1 ? <button disabled={picked.length === 0 || picked.length >= events.length} onClick={async () => { try { const r = await api(`/api/issues/${i.id}/split`, { method: "POST", body: { eventIds: picked } }); nav(`/issues/${r.newIssueId}`); } catch (e) { setErr((e as Error).message); } }}>Split selected into new issue</button> : null}>
          <div className="tablewrap"><table>
            <thead><tr>{events.length > 1 ? <th /> : null}<th>Time</th><th>Source</th><th>Rule</th><th>Route</th><th>Detection</th><th>Message</th></tr></thead>
            <tbody>{events.map((e: any) => <tr key={e.id}>{events.length > 1 ? <td><input type="checkbox" aria-label={`Select event ${e.id}`} checked={picked.includes(e.id)} onChange={(x) => setPicked(x.target.checked ? [...picked, e.id] : picked.filter((p) => p !== e.id))} /></td> : null}<td className="note">{fmtTime(e.timestamp)}</td><td>{sourceLabel[e.source]}</td><td className="mono">{e.ruleId}</td><td className="mono">{e.route}</td><td>{e.detection}</td><td style={{ overflowWrap: "anywhere" }}>{e.message}</td></tr>)}</tbody>
          </table></div>
        </Panel>
      </div>
    </>
  );
}
