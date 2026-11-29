import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Camera, ChevronRight, FileText, GitMerge, Loader2, Network, ScrollText, Split, Terminal, Gauge, Accessibility, LayoutTemplate, Server, Code2, Maximize2 } from "lucide-react";
import { api, useLoad } from "../lib/api.js";
import { ago, cn, fmtTime, STATUSES } from "../lib/utils.js";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Checkbox, Dialog, DialogContent, Input, Select, Tabs, TabsContent, TabsList, TabsTrigger, Tip } from "../components/ui/primitives.js";
import { NotesCard } from "./Notes.js";
import { BasisBadge, Empty, ErrorBox, KV, LoadingRows, SeverityBadge, StatusLabel } from "../components/domain.js";

const SOURCE: Record<string, string> = { scanner: "Scanner (Playwright)", "frontend-sdk": "Frontend SDK", "otlp-trace": "OpenTelemetry trace", "otlp-log": "OpenTelemetry log" };
const KIND_ICON: Record<string, React.ReactNode> = { screenshot: <Camera />, console: <Terminal />, network: <Network />, "http-response": <Network />, accessibility: <Accessibility />, performance: <Gauge />, layout: <LayoutTemplate />, metadata: <FileText />, navigation: <Network />, "sdk-event": <Code2 />, "otlp-span": <Server />, "otlp-log": <ScrollText /> };

export function IssuePage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, error, loading, reload } = useLoad<any>(`/api/issues/${id}`);
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorBox message={error} />;
  if (loading || !data) return <LoadingRows rows={10} />;
  const { issue: i, events, evidence, related, reports, notes, scans } = data;
  const patch = async (body: Record<string, unknown>) => {
    try {
      await api(`/api/issues/${i.id}`, { method: "PATCH", body });
      toast.success("Updated");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <>
      <div className="mb-1 flex items-center gap-1 text-xs text-muted-foreground">
        <Link to="/projects" className="hover:text-foreground">Projects</Link><ChevronRight className="size-3" />
        <Link to={`/projects/${i.projectId}/issues`} className="hover:text-foreground">Issues</Link><ChevronRight className="size-3" />{i.shortId}
      </div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-3xl">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <SeverityBadge s={i.severity} />
            <Badge className="font-mono">{i.shortId}</Badge>
            <Badge>{i.category}</Badge>
            <BasisBadge b={i.verification} />
          </div>
          <h1 className="text-xl font-semibold tracking-tight [overflow-wrap:anywhere]">{i.title}</h1>
          <p className="mt-1.5 text-[13px] text-muted-foreground">First seen {ago(i.firstSeenAt)} · last seen {ago(i.lastSeenAt)} · {i.eventCount} source event{i.eventCount === 1 ? "" : "s"} · {i.affectedRoutes.length} route{i.affectedRoutes.length === 1 ? "" : "s"}</p>
        </div>
        <Button variant="accent" disabled={busy} onClick={async () => { setBusy(true); try { const r = await api(`/api/issues/${i.id}/reports`, { method: "POST" }); toast.success("Report generated in 4 formats"); nav(`/reports/${r.id}`); } catch (e) { toast.error((e as Error).message); setBusy(false); } }}>
          {busy ? <Loader2 className="animate-spin" /> : <FileText />}{busy ? "Rendering 4 formats…" : "Generate report"}
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2">What happened <BasisBadge b="observed" /></CardTitle></CardHeader>
            <CardContent>
              <KV rows={[
                ["Observed", i.observedBehaviour],
                ["Expected", i.expectedBehaviour ?? <span className="text-muted-foreground">Not established</span>],
                ["Routes", <div className="flex flex-wrap gap-1">{i.affectedRoutes.map((r: string) => <code key={r} className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{r}</code>)}</div>],
              ]} />
            </CardContent>
          </Card>
          <Evidence evidence={evidence} />
          <Card>
            <CardHeader><CardTitle>Reproduction</CardTitle>{i.reproductionSteps.length ? <BasisBadge b="observed" /> : <BasisBadge b="unknown" />}</CardHeader>
            <CardContent className="text-[13px]">
              {i.reproductionSteps.length ? (
                <>
                  <p className="mb-2 text-xs text-muted-foreground">Derived from what the scanner actually did. Not user-reported.</p>
                  <ol className="grid gap-1.5">{i.reproductionSteps.map((s: string, n: number) => <li key={n} className="flex gap-2.5"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-medium">{n + 1}</span><span className="[overflow-wrap:anywhere]">{s}</span></li>)}</ol>
                </>
              ) : <p className="text-muted-foreground">Not captured. Reproduction needs the user actions before the event, which are not collected.</p>}
            </CardContent>
          </Card>
          <Events issue={i} events={events} reload={reload} />
        </div>

        <aside className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
          <Card>
            <CardContent className="grid gap-3 text-[13px]">
              <Prop label="Status"><Select label="Status" value={i.status} onValueChange={(v) => patch({ status: v })} options={STATUSES.map((s) => ({ value: s, label: <StatusLabel s={s} /> }))} className="w-full" /></Prop>
              <Prop label="Owner"><Input defaultValue={i.owner ?? ""} placeholder="Unassigned" onBlur={(e) => { if ((e.target.value || null) !== i.owner) patch({ owner: e.target.value || null }); }} aria-label="Owner" /></Prop>
              <Prop label="Severity"><span className="flex items-center gap-2"><SeverityBadge s={i.severity} /><BasisBadge b="inferred" /></span></Prop>
              <Prop label="Confidence"><span className="capitalize">{i.confidence}</span></Prop>
              <Prop label="Users affected"><span className="text-muted-foreground">{i.affectedUserCount ?? "Not measured"}</span></Prop>
              <Prop label="Sessions">{i.affectedSessionCount == null ? <span className="text-muted-foreground">Not measured</span> : `${i.affectedSessionCount} anonymous`}</Prop>
              <Prop label="First seen">{fmtTime(i.firstSeenAt)}</Prop>
              <Prop label="Last seen">{fmtTime(i.lastSeenAt)}</Prop>
            </CardContent>
          </Card>
          <NotesCard issue={i} notes={notes ?? []} scans={scans ?? []} reload={reload} />
          <Card>
            <CardHeader><CardTitle>Why this assessment</CardTitle></CardHeader>
            <CardContent className="grid gap-3 text-[12.5px]">
              <div><div className="mb-1 text-xs font-medium text-muted-foreground">Severity</div><ul className="grid gap-1">{i.severityFactors.map((f: any, n: number) => <li key={n}>{f.effect}</li>)}</ul></div>
              <div><div className="mb-1 text-xs font-medium text-muted-foreground">Confidence</div><ul className="grid gap-1">{i.confidenceFactors.map((f: string, n: number) => <li key={n}>{f}</li>)}</ul></div>
              <div><div className="mb-1 text-xs font-medium text-muted-foreground">Grouping</div><p className="text-muted-foreground">{i.groupingReason}</p></div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Missing information</CardTitle><BasisBadge b="unknown" /></CardHeader>
            <CardContent><ul className="grid list-disc gap-1.5 pl-4 text-[12.5px]">{i.missingInformation.map((m: string, n: number) => <li key={n}>{m}</li>)}</ul></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Suggested investigation</CardTitle><BasisBadge b="suggested" /></CardHeader>
            <CardContent><ul className="grid list-disc gap-1.5 pl-4 text-[12.5px]">{i.suggestions.map((m: string, n: number) => <li key={n}>{m.replace(/^Suggestion \(not a confirmed cause\): /, "")}</li>)}</ul><p className="mt-2 text-xs text-muted-foreground">None of these is a confirmed cause.</p></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Related findings</CardTitle><BasisBadge b="correlated" /></CardHeader>
            {related.length === 0 ? <CardContent className="text-[12.5px] text-muted-foreground">None linked. Links need a shared trace id, or the same URL path within 120 s across different sources.</CardContent> : (
              <ul className="divide-y">{related.map((r: any) => <li key={r.id}><Link to={`/issues/${r.id}`} className="block px-4 py-2.5 hover:bg-muted/60"><div className="flex items-center gap-2"><SeverityBadge s={r.severity} /><span className="font-mono text-xs text-muted-foreground">{r.shortId}</span></div><div className="mt-1 text-[13px] font-medium">{r.title}</div><div className="text-xs text-muted-foreground">{r.reason}</div></Link></li>)}</ul>
            )}
          </Card>
          <Card>
            <CardHeader><CardTitle>Reports</CardTitle></CardHeader>
            {reports.length === 0 ? <CardContent className="text-[12.5px] text-muted-foreground">None generated yet.</CardContent> : <ul className="divide-y">{reports.map((r: any) => <li key={r.id}><Link to={`/reports/${r.id}`} className="flex items-center gap-2 px-4 py-2 text-[13px] hover:bg-muted/60"><FileText className="size-3.5 text-muted-foreground" />{fmtTime(r.generatedAt)}</Link></li>)}</ul>}
          </Card>
        </aside>
      </div>
    </>
  );
}

function Prop({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid grid-cols-[92px_1fr] items-center gap-2"><span className="text-xs text-muted-foreground">{label}</span><div className="min-w-0">{children}</div></div>;
}

function Evidence({ evidence }: { evidence: any[] }) {
  const [shot, setShot] = useState<any | null>(null);
  const shots = useMemo(() => evidence.filter((e, n) => e.kind === "screenshot" && evidence.findIndex((x) => x.storageRef === e.storageRef) === n), [evidence]);
  const others = evidence.filter((e) => e.kind !== "screenshot");
  const kinds = [...new Set(others.map((e) => e.kind))];
  return (
    <Card>
      <CardHeader><CardTitle>Evidence <span className="font-normal text-muted-foreground">({others.length + shots.length})</span></CardTitle><span className="text-xs text-muted-foreground">raw observations, as stored</span></CardHeader>
      {evidence.length === 0 ? <Empty title="No evidence attached" /> : (
        <CardContent>
          <Tabs defaultValue={shots.length ? "screenshot" : kinds[0]}>
            <TabsList className="mb-3 flex-wrap h-auto">
              {shots.length ? <TabsTrigger value="screenshot"><Camera />Screenshots <span className="text-xs opacity-60">{shots.length}</span></TabsTrigger> : null}
              {kinds.map((k) => <TabsTrigger key={k} value={k}>{KIND_ICON[k]}{k} <span className="text-xs opacity-60">{others.filter((e) => e.kind === k).length}</span></TabsTrigger>)}
            </TabsList>
            {shots.length ? (
              <TabsContent value="screenshot" className="grid gap-3 sm:grid-cols-2">
                {shots.map((e) => (
                  <figure key={e.id} className="overflow-hidden rounded-md border">
                    <button className="group relative block w-full cursor-zoom-in" onClick={() => setShot(e)} aria-label="Open screenshot">
                      <img src={`/api/evidence/${e.id}/file`} alt={`Screenshot of ${e.url ?? "the page"} when the finding was observed`} loading="lazy" className="aspect-[16/10] w-full bg-muted object-cover object-top" />
                      <span className="absolute right-2 top-2 rounded bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100"><Maximize2 className="size-3.5" /></span>
                    </button>
                    <figcaption className="border-t px-2.5 py-1.5 text-[11.5px] text-muted-foreground"><span className="font-mono">{e.id}</span> · {fmtTime(e.capturedAt)} · sha256 {e.sha256?.slice(0, 10)}…</figcaption>
                  </figure>
                ))}
              </TabsContent>
            ) : null}
            {kinds.map((k) => (
              <TabsContent key={k} value={k} className="grid gap-2">
                {others.filter((e) => e.kind === k).map((e) => (
                  <div key={e.id} className="rounded-md border">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b bg-muted/40 px-3 py-1.5 text-xs">
                      <span className="font-medium text-foreground">{e.title}</span>
                      <span className="font-mono text-muted-foreground">{e.id}</span>
                      <span className="ml-auto text-muted-foreground">{SOURCE[e.source]} · {fmtTime(e.capturedAt)}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 px-3 pt-2 text-[11.5px] text-muted-foreground">
                      <span>method: <code className="font-mono">{e.method}</code></span>
                      <span>redaction: {e.redactionState}</span>
                      {e.url ? <span className="font-mono">{e.url}</span> : null}
                    </div>
                    <pre className="m-3 mt-2 max-h-72 overflow-auto rounded bg-muted/60 p-2.5 font-mono text-[11.5px] leading-relaxed">{JSON.stringify(e.data, null, 2)}</pre>
                  </div>
                ))}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      )}
      <Dialog open={!!shot} onOpenChange={(o) => !o && setShot(null)}>
        {shot ? (
          <DialogContent title="Screenshot evidence" description={<span className="font-mono text-xs">{shot.id} · {shot.url} · {fmtTime(shot.capturedAt)} · sha256 {shot.sha256}</span>} className="max-w-5xl">
            <img src={`/api/evidence/${shot.id}/file`} alt={`Screenshot of ${shot.url ?? "the page"}`} className="w-full rounded border" />
          </DialogContent>
        ) : null}
      </Dialog>
    </Card>
  );
}

function Events({ issue, events, reload }: { issue: any; events: any[]; reload: () => void }) {
  const nav = useNavigate();
  const [picked, setPicked] = useState<string[]>([]);
  const [mergeId, setMergeId] = useState("");
  return (
    <Card>
      <CardHeader>
        <CardTitle>Source events <span className="font-normal text-muted-foreground">({events.length})</span></CardTitle>
        <div className="flex items-center gap-2">
          {events.length > 1 ? <Tip content="Move the selected events into a new issue. Events are never deleted."><Button variant="outline" size="sm" disabled={!picked.length || picked.length >= events.length} onClick={async () => { try { const r = await api(`/api/issues/${issue.id}/split`, { method: "POST", body: { eventIds: picked } }); toast.success("Split into a new issue"); nav(`/issues/${r.newIssueId}`); } catch (e) { toast.error((e as Error).message); } }}><Split />Split {picked.length || ""}</Button></Tip> : null}
          <MergeButton issue={issue} mergeId={mergeId} setMergeId={setMergeId} reload={reload} />
        </div>
      </CardHeader>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead><tr className="border-b text-left text-xs text-muted-foreground">{events.length > 1 ? <th className="w-8 px-3 py-2" /> : null}<th className="px-3 py-2 font-medium">Time</th><th className="px-3 py-2 font-medium">Source</th><th className="px-3 py-2 font-medium">Route</th><th className="px-3 py-2 font-medium">Message</th></tr></thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className={cn("border-b last:border-0", picked.includes(e.id) && "bg-accent-soft/50")}>
                {events.length > 1 ? <td className="px-3 py-2"><Checkbox aria-label={`Select event ${e.id}`} checked={picked.includes(e.id)} onCheckedChange={(v) => setPicked(v ? [...picked, e.id] : picked.filter((x) => x !== e.id))} /></td> : null}
                <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{fmtTime(e.timestamp)}</td>
                <td className="whitespace-nowrap px-3 py-2">{SOURCE[e.source]}</td>
                <td className="px-3 py-2 font-mono text-xs">{e.route}</td>
                <td className="px-3 py-2 [overflow-wrap:anywhere]">{e.message}{e.traceId ? <div className="font-mono text-[11px] text-muted-foreground">trace {e.traceId}</div> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function MergeButton({ issue, mergeId, setMergeId, reload }: { issue: any; mergeId: string; setMergeId: (v: string) => void; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const { data } = useLoad<any[]>(open ? `/api/projects/${issue.projectId}/issues` : null);
  const options = (data ?? []).filter((x) => x.id !== issue.id);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}><GitMerge />Merge</Button>
      <DialogContent title={`Merge into ${issue.shortId}`} description="The other issue's events move here and its fingerprint becomes an alias, so its future events join this issue. Source events are kept.">
        <Select label="Issue to merge" value={mergeId} onValueChange={setMergeId} placeholder="Choose an issue" options={options.map((x) => ({ value: x.id, label: `${x.shortId} · ${x.title.slice(0, 70)}` }))} className="w-full" />
        <Button disabled={!mergeId} onClick={async () => { try { await api(`/api/issues/${issue.id}/merge`, { method: "POST", body: { fromId: mergeId } }); toast.success("Merged"); setOpen(false); setMergeId(""); reload(); } catch (e) { toast.error((e as Error).message); } }}><GitMerge />Merge issues</Button>
      </DialogContent>
    </Dialog>
  );
}
