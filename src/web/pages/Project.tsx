import { useMemo, useState } from "react";
import { Link, Route, Routes, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Bug, CheckCircle2, Copy, FlaskConical, KeyRound, Loader2, Play, Plug, Radar, RotateCw, Search, ServerCog, ShieldAlert, Trash2, Globe, Code2 } from "lucide-react";
import { api, useLoad } from "../lib/api.js";
import { ago, cn, fmtTime, SEVERITIES, STATUSES } from "../lib/utils.js";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Select, Tip } from "../components/ui/primitives.js";
import { DataTable } from "../components/data-table.js";
import { BasisBadge, Empty, ErrorBox, KV, LoadingRows, PageHeader, SeverityBadge, SeverityBar, Stat, StatusLabel, SEV_LABEL } from "../components/domain.js";

const SEV_RANK = (s: string) => SEVERITIES.indexOf(s as any);

export function ProjectLayout() {
  const { id } = useParams();
  const { data: p, error, loading, reload } = useLoad<any>(`/api/projects/${id}`, (d) => (d.stats.lastScan && ["queued", "running"].includes(d.stats.lastScan.status) ? 2000 : null));
  if (error) return <ErrorBox message={error} />;
  if (loading || !p) return <LoadingRows />;
  return (
    <>
      <div className="mb-1 text-xs text-muted-foreground"><Link to="/projects" className="hover:text-foreground">Projects</Link> / {p.name}</div>
      <Routes>
        <Route index element={<Overview p={p} reload={reload} />} />
        <Route path="issues" element={<Issues p={p} />} />
        <Route path="scans" element={<Scans p={p} reload={reload} />} />
        <Route path="integrations" element={<Integrations p={p} />} />
        <Route path="settings" element={<SettingsPage p={p} reload={reload} />} />
      </Routes>
    </>
  );
}

function ProjectTitle({ p, actions }: { p: any; actions?: React.ReactNode }) {
  return (
    <PageHeader
      meta={<>{p.targetKind === "test-fixture" ? <Tip content="A deliberately defective test site used for testing. Observations are real; the target is synthetic."><Badge className="border-sev-medium/40"><FlaskConical className="size-3" />test fixture</Badge></Tip> : null}<Badge>{p.environment}</Badge></>}
      title={p.name}
      description={<span className="inline-flex flex-wrap items-center gap-x-2"><span className="font-mono text-xs">{p.baseUrl}</span><span>· authorisation confirmed by {p.authorisationConfirmedBy} {ago(p.authorisationConfirmedAt)}</span></span>}
      actions={actions}
    />
  );
}

function useRunScan(p: any, reload: () => void) {
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const running = p.stats.lastScan && ["queued", "running"].includes(p.stats.lastScan.status);
  const button = (
    <Button disabled={busy || running} onClick={async () => {
      setBusy(true);
      try {
        const r = await api(`/api/projects/${p.id}/scans`, { method: "POST" });
        toast.success("Scan started");
        reload();
        nav(`/scans/${r.id}`);
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setBusy(false);
      }
    }}>
      {running ? <Loader2 className="animate-spin" /> : <Play />}{running ? "Scan running" : "Run scan"}
    </Button>
  );
  return button;
}

function Overview({ p, reload }: { p: any; reload: () => void }) {
  const nav = useNavigate();
  const runButton = useRunScan(p, reload);
  const { data: scans } = useLoad<any[]>(`/api/projects/${p.id}/scans`);
  const { data: issues } = useLoad<any[]>(`/api/projects/${p.id}/issues`);
  const open = (issues ?? []).filter((i) => i.status === "open" || i.status === "investigating");
  const top = [...open].sort((a, b) => SEV_RANK(a.severity) - SEV_RANK(b.severity) || b.eventCount - a.eventCount).slice(0, 6);
  const last = scans?.find((s) => s.status === "completed");
  const categories = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of open) m.set(i.category, (m.get(i.category) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [open]);
  const sources = p.stats.sources;
  return (
    <>
      <ProjectTitle p={p} actions={<><Button variant="outline" onClick={() => nav(`/projects/${p.id}/issues`)}><Bug />Issues</Button>{runButton}</>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Open issues</CardTitle><span className="text-xs text-muted-foreground">from stored issues · {p.stats.totalIssues} total</span></CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="Open" value={p.stats.openIssues} />
              <Stat label="Scans run" value={p.stats.scanCount} />
              <Stat label="Pages in last scan" value={last?.coverage?.pagesVisited ?? "–"} hint={last ? ago(last.finishedAt) : "no completed scan"} />
              <Stat label="Telemetry events" value={sources.frontendSdk.events + sources.opentelemetry.events} hint="SDK + OpenTelemetry" />
            </div>
            <SeverityBar counts={p.stats.bySeverity} />
            {categories.length ? (
              <div className="flex flex-wrap gap-1.5">
                {categories.map(([c, n]) => <Link key={c} to={`/projects/${p.id}/issues?category=${c}`}><Badge className="hover:bg-muted">{c}<span className="tabular-nums text-foreground">{n}</span></Badge></Link>)}
              </div>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Data sources</CardTitle><Link to={`/projects/${p.id}/integrations`} className="text-xs text-accent hover:underline">Configure</Link></CardHeader>
          <CardContent className="grid gap-3 text-[13px]">
            <SourceRow icon={<Globe />} name="Website scanner" state="built in" ok detail="Public pages as a browser sees them" />
            <SourceRow icon={<Code2 />} name="Frontend SDK" state={sources.frontendSdk.connected ? `${sources.frontendSdk.events} events · ${ago(sources.frontendSdk.lastEventAt)}` : "not connected"} ok={sources.frontendSdk.connected} detail="Errors and failed requests from real users" />
            <SourceRow icon={<ServerCog />} name="OpenTelemetry" state={sources.opentelemetry.connected ? `${sources.opentelemetry.events} error records · ${ago(sources.opentelemetry.lastEventAt)}` : "not connected"} ok={sources.opentelemetry.connected} detail="Backend error spans and logs" />
            {!sources.opentelemetry.connected ? <p className="flex gap-1.5 text-xs text-muted-foreground"><ShieldAlert className="mt-0.5 size-3.5 shrink-0" />Without backend telemetry, server-side behaviour is unknown. A URL scan cannot see it.</p> : null}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Highest-severity open issues</CardTitle><Link to={`/projects/${p.id}/issues`} className="text-xs text-accent hover:underline">View all</Link></CardHeader>
          {top.length === 0 ? <Empty icon={<CheckCircle2 />} title={issues ? "No open issues" : "Loading…"}>{p.stats.scanCount === 0 ? "Run the first scan to collect real findings." : "Nothing open in the stored data."}</Empty> : (
            <ul className="divide-y">
              {top.map((i) => (
                <li key={i.id}>
                  <Link to={`/issues/${i.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/60">
                    <SeverityBadge s={i.severity} />
                    <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">{i.shortId}</span>
                    <span className="min-w-0 flex-1 truncate text-[13px]">{i.title}</span>
                    <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{i.eventCount} ev · {i.affectedRoutes.length} route{i.affectedRoutes.length === 1 ? "" : "s"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader><CardTitle>Recent scans</CardTitle><Link to={`/projects/${p.id}/scans`} className="text-xs text-accent hover:underline">History</Link></CardHeader>
          {!scans?.length ? <Empty icon={<Radar />} title="No scans yet">Run a scan to collect findings.</Empty> : (
            <ul className="divide-y">
              {scans.slice(0, 6).map((s) => (
                <li key={s.id}>
                  <Link to={`/scans/${s.id}`} className="flex items-center gap-2 px-4 py-2.5 text-[13px] hover:bg-muted/60">
                    <ScanStatus s={s.status} />
                    <span className="text-muted-foreground">{ago(s.startedAt ?? s.finishedAt)}</span>
                    <span className="ml-auto tabular-nums text-xs text-muted-foreground">{s.coverage ? `${s.coverage.pagesVisited} pages` : ""}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function SourceRow({ icon, name, state, ok, detail }: { icon: React.ReactNode; name: string; state: string; ok: boolean; detail: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-muted-foreground [&_svg]:size-4">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 font-medium">{name}<span className={cn("size-1.5 rounded-full", ok ? "bg-ok" : "bg-muted-foreground/40")} /></div>
        <div className="text-xs text-muted-foreground">{state} · {detail}</div>
      </div>
    </div>
  );
}

export function ScanStatus({ s }: { s: string }) {
  const map: Record<string, string> = { completed: "text-ok border-ok/30 bg-ok/8", failed: "text-sev-critical border-sev-critical/30 bg-sev-critical/8", running: "text-accent border-accent/30 bg-accent/8", queued: "text-accent border-accent/30", stopped: "text-muted-foreground" };
  return <Badge className={cn("capitalize", map[s])}>{s === "running" ? <Loader2 className="size-3 animate-spin" /> : null}{s}</Badge>;
}

function Issues({ p }: { p: any }) {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "active";
  const severity = params.get("severity") ?? "all";
  const category = params.get("category") ?? "all";
  const [q, setQ] = useState("");
  const { data, error, loading } = useLoad<any[]>(`/api/projects/${p.id}/issues`);
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(params);
    n.set(k, v);
    setParams(n, { replace: true });
  };
  const all = data ?? [];
  const byStatus = (i: any) => (status === "active" ? i.status === "open" || i.status === "investigating" : status === "all" ? true : i.status === status);
  const rows = all.filter((i) => byStatus(i) && (severity === "all" || i.severity === severity) && (category === "all" || i.category === category) && (!q || `${i.shortId} ${i.title} ${i.affectedRoutes.join(" ")}`.toLowerCase().includes(q.toLowerCase())));
  const cats = [...new Set(all.map((i) => i.category))].sort();
  const count = (s: string) => all.filter((i) => (s === "active" ? i.status === "open" || i.status === "investigating" : s === "all" ? true : i.status === s)).length;
  return (
    <>
      <ProjectTitle p={p} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex h-8 items-center gap-0.5 rounded-md bg-muted p-0.5" role="tablist" aria-label="Status">
          {["active", ...STATUSES, "all"].map((s) => (
            <button key={s} role="tab" aria-selected={status === s} onClick={() => set("status", s)} className={cn("h-7 rounded px-2.5 text-[13px] capitalize text-muted-foreground cursor-pointer", status === s && "bg-card text-foreground shadow-xs")}>
              {s} <span className="tabular-nums text-xs opacity-70">{count(s)}</span>
            </button>
          ))}
        </div>
        <div className="relative w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="Search title, id, route" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search issues" />
        </div>
        <Select label="Severity" value={severity} onValueChange={(v) => set("severity", v)} options={[{ value: "all", label: "All severities" }, ...SEVERITIES.map((s) => ({ value: s, label: SEV_LABEL[s] }))]} className="w-36" />
        <Select label="Category" value={category} onValueChange={(v) => set("category", v)} options={[{ value: "all", label: "All categories" }, ...cats.map((c) => ({ value: c, label: c }))]} className="w-44" />
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} of {all.length}</span>
      </div>
      <Card>
        {error ? <div className="p-4"><ErrorBox message={error} /></div> : loading ? <LoadingRows /> : rows.length === 0 ? (
          <Empty icon={<Bug />} title={all.length ? "No issues match these filters" : "No issues recorded"}>{all.length ? "Change the filters above." : "Issues appear after a scan, or when connected telemetry reports errors."}</Empty>
        ) : (
          <DataTable
            label="Issues"
            data={rows}
            rowKey={(i) => i.id}
            onOpen={(i) => nav(`/issues/${i.id}`)}
            initialSort={[{ id: "severity", desc: false }]}
            columns={[
              { id: "severity", header: "Severity", sortValue: (i) => SEV_RANK(i.severity), cell: (i) => <SeverityBadge s={i.severity} />, className: "w-24" },
              { id: "id", header: "ID", sortValue: (i) => Number(i.shortId.replace(/\D/g, "")), cell: (i) => <span className="font-mono text-xs text-muted-foreground">{i.shortId}</span>, className: "w-16" },
              { id: "title", header: "Issue", sortValue: (i) => i.title, cell: (i) => (
                <div className="min-w-0">
                  <div className="font-medium [overflow-wrap:anywhere]">{i.title}</div>
                  <div className="truncate font-mono text-[11.5px] text-muted-foreground">{i.affectedRoutes.slice(0, 3).join("  ")}{i.affectedRoutes.length > 3 ? `  +${i.affectedRoutes.length - 3}` : ""}</div>
                </div>
              ) },
              { id: "category", header: "Category", sortValue: (i) => i.category, cell: (i) => <span className="text-muted-foreground">{i.category}</span> },
              { id: "status", header: "Status", sortValue: (i) => i.status, cell: (i) => <StatusLabel s={i.status} /> },
              { id: "confidence", header: "Confidence", sortValue: (i) => ["high", "medium", "low"].indexOf(i.confidence), cell: (i) => <span className="capitalize text-muted-foreground">{i.confidence}</span> },
              { id: "events", header: "Events", align: "right", sortValue: (i) => i.eventCount, cell: (i) => i.eventCount },
              { id: "last", header: "Last seen", sortValue: (i) => i.lastSeenAt, cell: (i) => <span className="whitespace-nowrap text-muted-foreground">{ago(i.lastSeenAt)}</span> },
            ]}
          />
        )}
      </Card>
      <p className="mt-2 text-xs text-muted-foreground">Tip: focus the table and use <kbd className="font-mono">j</kbd>/<kbd className="font-mono">k</kbd> to move, Enter to open. <kbd className="font-mono">⌘K</kbd> searches everything.</p>
    </>
  );
}

function Scans({ p, reload }: { p: any; reload: () => void }) {
  const nav = useNavigate();
  const runButton = useRunScan(p, reload);
  const { data, error, loading } = useLoad<any[]>(`/api/projects/${p.id}/scans`, (d) => (d.some((s) => ["queued", "running"].includes(s.status)) ? 2000 : null));
  const cfg = p.scanConfig;
  return (
    <>
      <ProjectTitle p={p} actions={runButton} />
      <Card className="mb-4">
        <CardHeader><CardTitle>Scan scope and limits</CardTitle><Link to={`/projects/${p.id}/settings`} className="text-xs text-accent hover:underline">Edit</Link></CardHeader>
        <CardContent>
          <KV rows={[
            ["Scope", <span className="font-mono text-xs">{new URL(p.baseUrl).origin} only</span>],
            ["Limits", `${cfg.maxPages} pages · depth ${cfg.maxDepth} · ${cfg.requestTimeoutMs / 1000}s per request · ${cfg.totalTimeoutMs / 1000}s total`],
            ["Viewports", cfg.viewports.map((v: any) => `${v.name} ${v.width}×${v.height}`).join(", ")],
            ["Behaviour", `GET only · no forms · no login · robots.txt ${cfg.respectRobots ? "honoured" : "ignored"} · state-changing requests blocked`],
          ]} />
        </CardContent>
      </Card>
      <Card>
        {error ? <div className="p-4"><ErrorBox message={error} /></div> : loading ? <LoadingRows /> : !data?.length ? <Empty icon={<Radar />} title="No scans yet" action={runButton}>Each scan is a real, bounded browser inspection of the approved origin.</Empty> : (
          <DataTable
            label="Scans"
            data={data}
            rowKey={(s) => s.id}
            onOpen={(s) => nav(`/scans/${s.id}`)}
            initialSort={[{ id: "started", desc: true }]}
            columns={[
              { id: "status", header: "Status", sortValue: (s) => s.status, cell: (s) => <ScanStatus s={s.status} /> },
              { id: "started", header: "Started", sortValue: (s) => s.startedAt ?? "", cell: (s) => fmtTime(s.startedAt) },
              { id: "dur", header: "Duration", align: "right", sortValue: (s) => (s.finishedAt && s.startedAt ? Date.parse(s.finishedAt) - Date.parse(s.startedAt) : 0), cell: (s) => (s.finishedAt && s.startedAt ? `${Math.round((Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 1000)}s` : "–") },
              { id: "pages", header: "Pages", align: "right", sortValue: (s) => s.coverage?.pagesVisited ?? 0, cell: (s) => s.coverage?.pagesVisited ?? "–" },
              { id: "links", header: "Links checked", align: "right", sortValue: (s) => s.coverage?.linksChecked ?? 0, cell: (s) => s.coverage?.linksChecked ?? "–" },
              { id: "browser", header: "Browser", cell: (s) => <span className="text-muted-foreground">{s.browserVersion ?? "–"}</span> },
              { id: "err", header: "Error", cell: (s) => (s.error ? <span className="text-sev-critical">{s.error}</span> : null) },
            ]}
          />
        )}
      </Card>
    </>
  );
}

function CopyBlock({ text, label }: { text: string; label: string }) {
  return (
    <div className="group relative">
      <pre className="overflow-x-auto rounded-md border bg-muted/60 p-3 pr-12 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all">{text}</pre>
      <Button variant="outline" size="icon" className="absolute right-2 top-2 size-7" aria-label={`Copy ${label}`} onClick={() => navigator.clipboard?.writeText(text).then(() => toast.success(`${label} copied`))}><Copy /></Button>
    </div>
  );
}

function Integrations({ p }: { p: any }) {
  const origin = window.location.origin;
  const [key, setKey] = useState<string | null>(null);
  const k = key ?? `${p.ingestKeyPrefix}… (rotate to reveal a new key)`;
  const s = p.stats.sources;
  return (
    <>
      <ProjectTitle p={p} />
      <div className="grid gap-4">
        <div className="flex gap-2 rounded-md border bg-accent-soft/60 px-3 py-2 text-[13px]"><ShieldAlert className="mt-0.5 size-4 shrink-0 text-accent" />A public URL scan cannot see private server code, databases, internal APIs or server logs. Backend visibility needs the instrumentation below, and ReproPack stores only the fields listed.</div>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="size-4" />Ingest key</CardTitle>
            <Button variant="outline" size="sm" onClick={async () => { if (!confirm("Rotate the ingest key? The old key stops working immediately.")) return; const r = await api(`/api/projects/${p.id}/rotate-ingest-key`, { method: "POST" }); setKey(r.ingestKey); toast.success("New key generated. Copy it now."); }}><RotateCw />Rotate key</Button>
          </CardHeader>
          <CardContent className="grid gap-2 text-[13px]">
            <p className="text-muted-foreground">Current key starts with <code className="font-mono">{p.ingestKeyPrefix}</code>. Only its hash is stored, so it can never be shown again; rotate to get a new one.</p>
            {key ? <CopyBlock text={key} label="Ingest key" /> : null}
          </CardContent>
        </Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Code2 className="size-4" />Frontend SDK</CardTitle><Badge className={s.frontendSdk.connected ? "text-ok border-ok/30" : ""}>{s.frontendSdk.connected ? `receiving · last ${ago(s.frontendSdk.lastEventAt)}` : "not connected"}</Badge></CardHeader>
            <CardContent className="grid gap-3 text-[13px]">
              <p className="text-muted-foreground">Add to every page. Accepted only from <code className="font-mono">{new URL(p.baseUrl).origin}</code>.</p>
              <CopyBlock label="Snippet" text={`<script src="${origin}/sdk/repropack.js"\n        data-key="${k}" defer></script>`} />
              <KV rows={[
                ["Collected", "Error name and message (secrets scrubbed), 2 stack lines, page path without query, request method + path + status, a random per-tab session id"],
                ["Never collected", "Cookies, tokens, headers, request/response bodies, form values, user ids"],
                ["Opt-out", <code className="font-mono text-xs">window.__REPROPACK_OPTOUT__ = true</code>],
                ["Limits", "20 events per page view; 240 per minute per project"],
              ]} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ServerCog className="size-4" />OpenTelemetry (OTLP/HTTP JSON)</CardTitle><Badge className={s.opentelemetry.connected ? "text-ok border-ok/30" : ""}>{s.opentelemetry.connected ? `receiving · last ${ago(s.opentelemetry.lastEventAt)}` : "not connected"}</Badge></CardHeader>
            <CardContent className="grid gap-3 text-[13px]">
              <p className="text-muted-foreground">Point any OpenTelemetry SDK or Collector at ReproPack. Only error spans (ERROR status or HTTP 5xx) and ERROR+ log records are stored.</p>
              <CopyBlock label="Environment" text={`OTEL_EXPORTER_OTLP_ENDPOINT=${origin}\nOTEL_EXPORTER_OTLP_PROTOCOL=http/json\nOTEL_EXPORTER_OTLP_HEADERS=x-repropack-key=${k}`} />
              <KV rows={[
                ["Endpoints", <code className="font-mono text-xs">POST /v1/traces, POST /v1/logs</code>],
                ["Not supported", "Protobuf encoding (returns 415)"],
                ["Correlation", <span className="inline-flex flex-wrap items-center gap-1">Shared trace id, or same URL path within 120 s <BasisBadge b="correlated" /></span>],
              ]} />
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Plug className="size-4" />Not yet available</CardTitle></CardHeader>
          <CardContent className="text-[13px] text-muted-foreground">GitHub/GitLab/Jira issue export, Slack posting and CI-triggered scans are planned and not implemented. Reports can be downloaded and attached by hand.</CardContent>
        </Card>
      </div>
    </>
  );
}

function SettingsPage({ p, reload }: { p: any; reload: () => void }) {
  const nav = useNavigate();
  const [cfg, setCfg] = useState({ maxPages: p.scanConfig.maxPages, maxDepth: p.scanConfig.maxDepth, name: p.name, environment: p.environment });
  return (
    <>
      <ProjectTitle p={p} />
      <div className="grid max-w-2xl gap-4">
        <Card>
          <CardHeader><CardTitle>Project and scan limits</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Label>Name<Input value={cfg.name} onChange={(e) => setCfg({ ...cfg, name: e.target.value })} /></Label>
              <Label>Environment<Input value={cfg.environment} onChange={(e) => setCfg({ ...cfg, environment: e.target.value })} /></Label>
              <Label>Max pages (1–25)<Input type="number" min={1} max={25} value={cfg.maxPages} onChange={(e) => setCfg({ ...cfg, maxPages: Number(e.target.value) })} /></Label>
              <Label>Crawl depth (0–3)<Input type="number" min={0} max={3} value={cfg.maxDepth} onChange={(e) => setCfg({ ...cfg, maxDepth: Number(e.target.value) })} /></Label>
            </div>
            <div><Button onClick={async () => { await api(`/api/projects/${p.id}`, { method: "PATCH", body: { name: cfg.name, environment: cfg.environment, scanConfig: { ...p.scanConfig, maxPages: cfg.maxPages, maxDepth: cfg.maxDepth } } }); toast.success("Saved"); reload(); }}>Save changes</Button></div>
          </CardContent>
        </Card>
        <Card className="border-sev-critical/30">
          <CardHeader><CardTitle>Data and retention</CardTitle></CardHeader>
          <CardContent className="grid gap-3 text-[13px]">
            <p className="text-muted-foreground">Events and evidence are deleted automatically after 30 days. Deleting the project removes its scans, events, screenshots, issues and reports immediately.</p>
            <div><Button variant="destructive" onClick={async () => { if (!confirm(`Delete "${p.name}" and all of its data? This cannot be undone.`)) return; await api(`/api/projects/${p.id}`, { method: "DELETE" }); toast.success("Project deleted"); nav("/projects"); }}><Trash2 />Delete project and all evidence</Button></div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
