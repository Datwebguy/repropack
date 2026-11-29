import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Ban, CheckCircle2, FileSearch, Square } from "lucide-react";
import { api, useLoad } from "../lib/api.js";
import { ago, fmtTime, SEVERITIES } from "../lib/utils.js";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "../components/ui/primitives.js";
import { DataTable } from "../components/data-table.js";
import { Empty, ErrorBox, KV, LoadingRows, PageHeader, SeverityBadge, Stat } from "../components/domain.js";
import { ScanStatus } from "./Project.js";

export function ScanPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: s, error, loading, reload } = useLoad<any>(`/api/scans/${id}`, (d) => (["queued", "running"].includes(d.status) ? 1500 : null));
  if (error) return <ErrorBox message={error} />;
  if (loading || !s) return <LoadingRows />;
  const running = ["queued", "running"].includes(s.status);
  const cov = s.coverage;
  const elapsed = s.startedAt ? Math.round(((s.finishedAt ? Date.parse(s.finishedAt) : Date.now()) - Date.parse(s.startedAt)) / 1000) : 0;
  const issues = [...s.issues].sort((a: any, b: any) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity));
  return (
    <>
      <div className="mb-1 text-xs text-muted-foreground"><Link to="/projects" className="hover:text-foreground">Projects</Link> / <Link to={`/projects/${s.projectId}/scans`} className="hover:text-foreground">Scans</Link> / {s.id}</div>
      <PageHeader
        meta={<><ScanStatus s={s.status} /><Badge>{s.browserVersion ?? "browser starting"}</Badge><Badge>scanner {s.scannerVersion}</Badge></>}
        title={`Scan ${fmtTime(s.startedAt)}`}
        description={`Requested by ${s.requestedBy} · ${s.finishedAt ? `finished ${ago(s.finishedAt)}` : "in progress"} · ${elapsed}s`}
        actions={running ? <Button variant="outline" onClick={async () => { await api(`/api/scans/${s.id}/stop`, { method: "POST" }); toast("Stopping scan"); reload(); }}><Square />Stop scan</Button> : <Button variant="outline" onClick={() => nav(`/projects/${s.projectId}/issues`)}>View all project issues</Button>}
      />
      {s.error ? <div className="mb-4"><ErrorBox message={s.error} /></div> : null}
      <div className="grid gap-4">
        <Card>
          <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <Stat label="Pages visited" value={s.pages.length} hint={cov ? `of ${cov.pagesPlanned} discovered` : running ? "updating live" : undefined} />
            <Stat label="Links checked" value={cov?.linksChecked ?? "–"} hint="same origin only" />
            <Stat label="Issues with events" value={s.issues.length} />
            <Stat label="robots.txt" value={<span className="text-base">{cov?.robotsTxt ?? "–"}</span>} />
            <Stat label="Duration" value={`${elapsed}s`} />
          </CardContent>
        </Card>
        {cov ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><CheckCircle2 className="size-4 text-ok" />What this scan did</CardTitle></CardHeader>
              <CardContent>
                <KV rows={[
                  ["Scope", <span className="font-mono text-xs">{cov.scopeOrigin}</span>],
                  ["Viewports", cov.viewportsTested.join(", ")],
                  ["External links", "not checked (out of scope)"],
                  ["Skipped", cov.pagesSkipped.length ? (
                    <ul className="grid gap-1">{cov.pagesSkipped.slice(0, 8).map((p: any, i: number) => <li key={i}><span className="font-mono text-xs">{p.url}</span><div className="text-xs text-muted-foreground">{p.reason}</div></li>)}</ul>
                  ) : "none"],
                ]} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Ban className="size-4 text-muted-foreground" />What this scan could not see</CardTitle></CardHeader>
              <CardContent><ul className="grid list-disc gap-1.5 pl-4 text-[13px] text-muted-foreground">{s.limitations.map((l: string, i: number) => <li key={i}>{l}</li>)}</ul></CardContent>
            </Card>
          </div>
        ) : null}
        <Card>
          <CardHeader><CardTitle>Findings from this scan</CardTitle><span className="text-xs text-muted-foreground">{issues.length} issue(s)</span></CardHeader>
          {issues.length === 0 ? <Empty icon={<FileSearch />} title={running ? "Scanning…" : "No findings"}>{running ? "Findings appear when the scan completes." : "Nothing was recorded within this scan's coverage. That does not prove the application is free of problems; see what the scan could not see."}</Empty> : (
            <DataTable label="Findings" data={issues} rowKey={(i: any) => i.id} onOpen={(i: any) => nav(`/issues/${i.id}`)} columns={[
              { id: "sev", header: "Severity", cell: (i: any) => <SeverityBadge s={i.severity} />, className: "w-24" },
              { id: "id", header: "ID", cell: (i: any) => <span className="font-mono text-xs text-muted-foreground">{i.shortId}</span>, className: "w-16" },
              { id: "title", header: "Issue", cell: (i: any) => <span className="font-medium">{i.title}</span> },
              { id: "cat", header: "Category", cell: (i: any) => <span className="text-muted-foreground">{i.category}</span> },
              { id: "ev", header: "Events", align: "right", cell: (i: any) => i.eventCount },
            ]} />
          )}
        </Card>
        <Card>
          <CardHeader><CardTitle>Pages visited</CardTitle><span className="text-xs text-muted-foreground">{s.pages.length}</span></CardHeader>
          {s.pages.length === 0 ? <Empty title={running ? "Waiting for the first page…" : "No pages recorded"} /> : (
            <DataTable label="Pages" data={s.pages} rowKey={(p: any) => p.url} initialSort={[{ id: "visited", desc: false }]} columns={[
              { id: "route", header: "Route", sortValue: (p: any) => p.route, cell: (p: any) => <div><span className="font-mono text-xs">{p.route}</span>{p.error ? <div className="text-xs text-sev-critical">{p.error}</div> : null}</div> },
              { id: "status", header: "HTTP", align: "right", sortValue: (p: any) => p.status ?? 0, cell: (p: any) => <span className={p.status >= 400 ? "font-medium text-sev-critical" : ""}>{p.status ?? "–"}</span> },
              { id: "depth", header: "Depth", align: "right", sortValue: (p: any) => p.depth, cell: (p: any) => p.depth },
              { id: "title", header: "Title", cell: (p: any) => p.title ?? <span className="text-muted-foreground">none</span> },
              { id: "load", header: "Load", align: "right", sortValue: (p: any) => p.loadMs ?? 0, cell: (p: any) => (p.loadMs != null ? `${p.loadMs} ms` : "–") },
              { id: "visited", header: "Visited", sortValue: (p: any) => p.visitedAt, cell: (p: any) => <span className="text-muted-foreground">{fmtTime(p.visitedAt)}</span> },
            ]} />
          )}
        </Card>
      </div>
    </>
  );
}
