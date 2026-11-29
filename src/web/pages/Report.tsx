import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Panel, State, useLoad } from "../ui.js";

const TABS = [
  { key: "page", label: "Page", file: "page.html", note: "Hyper Elements root: Page. Responsive web report." },
  { key: "email", label: "Email", file: "email.html", note: "Hyper Elements root: Email. Operational incident update. Rendered and previewed only; ReproPack never sends it." },
  { key: "document", label: "Document (PDF)", file: "document.pdf", note: "Hyper Elements root: Document. Printable A4 handoff." },
  { key: "canvas", label: "Canvas (image)", file: "card.png", note: "Hyper Elements root: Canvas. Compact issue card, 1200×630 at 2×." },
] as const;

export function ReportPage() {
  const { id } = useParams();
  const { data, error, loading } = useLoad<any>(`/api/reports/${id}`);
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("page");
  if (loading || error || !data) return <State loading={loading} error={error}><></></State>;
  const { vm, checks } = data;
  const t = TABS.find((x) => x.key === tab)!;
  const c = checks[tab];
  const base = `/api/reports/${id}`;
  return (
    <>
      <div className="crumbs"><Link to="/projects">Projects</Link> / <Link to={`/issues/${vm.issue.id}`}>{vm.issue.shortId}</Link> / report</div>
      <div className="head">
        <div>
          <h1>Report <span className="mono" style={{ fontSize: 14 }}>{vm.reportId}</span></h1>
          <div className="sub">{vm.issue.title} · generated {vm.generatedAt} from one canonical issue record</div>
        </div>
        <div className="row">
          <a className="btn" href={`${base}/page.html`} target="_blank" rel="noreferrer">Open page</a>
          <a className="btn" href={`${base}/email.html?download=1`}>Email .html</a>
          <a className="btn" href={`${base}/email.txt`} target="_blank" rel="noreferrer">Email .txt</a>
          <a className="btn" href={`${base}/document.pdf?download=1`}>PDF (A4)</a>
          <a className="btn" href={`${base}/document.pdf?download=1&size=letter`}>PDF (Letter)</a>
          <a className="btn" href={`${base}/card.png?download=1`}>PNG</a>
          <a className="btn" href={`${base}/card.svg?download=1`}>SVG</a>
        </div>
      </div>
      <div className="tabs" role="tablist" aria-label="Report format">
        {TABS.map((x) => <a key={x.key} href="#" role="tab" aria-selected={tab === x.key} className={tab === x.key ? "active" : ""} onClick={(e) => { e.preventDefault(); setTab(x.key); }}>{x.label}</a>)}
      </div>
      <div className="note" style={{ marginBottom: 8 }}>{t.note} Checks: <b>{c.errors}</b> error(s), <b>{c.warnings}</b> warning(s), <b>{c.notes}</b> note(s).</div>
      {tab === "canvas" ? <img className="shot" src={`${base}/card.png`} alt={`Issue card for ${vm.issue.shortId}: ${vm.issue.title}`} style={{ width: "100%", maxWidth: 1200 }} /> : <iframe className="iframe" title={`${t.label} preview`} src={`${base}/${t.file}`} sandbox="" />}
      {c.messages.length ? <Panel title="Hyper Elements diagnostics for this format"><ul style={{ margin: 0, paddingLeft: 16 }}>{c.messages.map((m: string, i: number) => <li key={i} className="mono" style={{ marginBottom: 3 }}>{m}</li>)}</ul></Panel> : <div className="note" style={{ marginTop: 8 }}>No diagnostics were raised for this format.</div>}
    </>
  );
}
