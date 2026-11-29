import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Boxes, Copy, FlaskConical, Globe, Plus, ShieldCheck } from "lucide-react";
import { api, useLoad } from "../lib/api.js";
import { ago } from "../lib/utils.js";
import { Badge, Button, Card, Checkbox, Dialog, DialogContent, Input, Label } from "../components/ui/primitives.js";
import { DataTable } from "../components/data-table.js";
import { Empty, ErrorBox, LoadingRows, PageHeader, SeverityBar } from "../components/domain.js";

export function Projects() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(params.get("new") === "1");
  useEffect(() => setOpen(params.get("new") === "1" || open), [params]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, error, loading, reload } = useLoad<any[]>("/api/projects");
  const close = (o: boolean) => {
    setOpen(o);
    if (!o) setParams({});
  };
  return (
    <>
      <PageHeader
        title="Projects"
        description="Each project is one application you own or are authorised to test."
        actions={<Button onClick={() => setOpen(true)}><Plus />New project</Button>}
      />
      <Card>
        {error ? <div className="p-4"><ErrorBox message={error} /></div> : loading ? <LoadingRows /> : data?.length === 0 ? (
          <Empty icon={<Boxes />} title="No projects yet" action={<Button onClick={() => setOpen(true)}><Plus />Create your first project</Button>}>
            A project holds one application URL. ReproPack scans it only after you confirm you are authorised to test it.
          </Empty>
        ) : (
          <DataTable
            label="Projects"
            data={data!}
            rowKey={(p) => p.id}
            onOpen={(p) => nav(`/projects/${p.id}`)}
            initialSort={[{ id: "open", desc: true }]}
            columns={[
              { id: "name", header: "Project", sortValue: (p) => p.name.toLowerCase(), cell: (p) => (
                <div className="flex items-center gap-2">
                  <span className="font-medium">{p.name}</span>
                  {p.targetKind === "test-fixture" ? <Badge className="border-sev-medium/40 text-[color-mix(in_oklch,var(--sev-medium)_70%,black)] dark:text-sev-medium"><FlaskConical className="size-3" />test fixture</Badge> : null}
                </div>
              ) },
              { id: "url", header: "Target", cell: (p) => <span className="font-mono text-xs text-muted-foreground">{p.baseUrl}</span> },
              { id: "env", header: "Env", sortValue: (p) => p.environment, cell: (p) => <Badge>{p.environment}</Badge> },
              { id: "last", header: "Last scan", sortValue: (p) => p.stats.lastScan?.finishedAt ?? "", cell: (p) => p.stats.lastScan ? <span className="text-muted-foreground">{p.stats.lastScan.status} · {ago(p.stats.lastScan.finishedAt)}</span> : <span className="text-muted-foreground">never</span> },
              { id: "open", header: "Open", align: "right", sortValue: (p) => p.stats.openIssues, cell: (p) => p.stats.openIssues },
              { id: "sev", header: "Open issues by severity", className: "w-[280px]", cell: (p) => <SeverityBar counts={p.stats.bySeverity} /> },
              { id: "src", header: "Sources", cell: (p) => (
                <div className="flex gap-1">
                  <Badge>scanner</Badge>
                  {p.stats.sources.frontendSdk.connected ? <Badge>SDK</Badge> : null}
                  {p.stats.sources.opentelemetry.connected ? <Badge>OTel</Badge> : null}
                </div>
              ) },
            ]}
          />
        )}
      </Card>
      <Dialog open={open} onOpenChange={close}>
        <NewProject onCreated={() => void reload()} />
      </Dialog>
    </>
  );
}

function NewProject({ onCreated }: { onCreated: () => void }) {
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", baseUrl: "", environment: "production", authorised: false, maxPages: 10, maxDepth: 2 });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ id: string; key: string } | null>(null);
  let host = "";
  try {
    host = f.baseUrl ? new URL(f.baseUrl).host : "";
  } catch {
    host = "";
  }
  if (created)
    return (
      <DialogContent title="Project created" description="Your ingest key is shown once. ReproPack stores only its hash.">
        <div className="flex items-center gap-2 rounded-md border bg-muted px-3 py-2 font-mono text-xs">
          <span className="flex-1 break-all">{created.key}</span>
          <Button variant="ghost" size="icon" aria-label="Copy key" onClick={() => navigator.clipboard?.writeText(created.key).then(() => toast.success("Key copied"))}><Copy /></Button>
        </div>
        <p className="text-[13px] text-muted-foreground">You need it only for the frontend SDK or OpenTelemetry. You can rotate it later in Integrations.</p>
        <Button onClick={() => nav(`/projects/${created.id}`)}>Open project</Button>
      </DialogContent>
    );
  return (
    <DialogContent title="New project" description="Add an application you own or are authorised to test.">
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr(null);
          setBusy(true);
          try {
            const r = await api("/api/projects", { method: "POST", body: { name: f.name, baseUrl: f.baseUrl, environment: f.environment, authorisationConfirmed: f.authorised, scanConfig: { maxPages: f.maxPages, maxDepth: f.maxDepth } } });
            setCreated({ id: r.project.id, key: r.ingestKey });
            onCreated();
            toast.success(`Project "${r.project.name}" created`);
          } catch (x) {
            setErr((x as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Label>Name<Input required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Marketing site" /></Label>
        <Label>Application URL<Input type="url" required value={f.baseUrl} onChange={(e) => setF({ ...f, baseUrl: e.target.value })} placeholder="https://www.example.com" /></Label>
        <div className="grid grid-cols-3 gap-3">
          <Label>Environment<Input value={f.environment} onChange={(e) => setF({ ...f, environment: e.target.value })} /></Label>
          <Label>Max pages<Input type="number" min={1} max={25} value={f.maxPages} onChange={(e) => setF({ ...f, maxPages: Number(e.target.value) })} /></Label>
          <Label>Crawl depth<Input type="number" min={0} max={3} value={f.maxDepth} onChange={(e) => setF({ ...f, maxDepth: Number(e.target.value) })} /></Label>
        </div>
        <div className="rounded-md border bg-muted/50 p-3 text-[12.5px] leading-relaxed text-muted-foreground">
          <div className="mb-1 flex items-center gap-1.5 font-medium text-foreground"><Globe className="size-3.5" />What a scan does</div>
          Opens up to {f.maxPages} pages on {host || "the approved origin"} in headless Chromium, GET only. Records console errors, failed requests, broken links and images, axe-core accessibility results, performance timings and layout overflow at 375, 768 and 1280 px. Never submits forms, logs in or follows logout/delete/payment routes. Honours robots.txt. Refuses private and internal addresses. Cannot see server code, databases or logs.
        </div>
        <label className="flex items-start gap-2.5 text-[13px]">
          <Checkbox checked={f.authorised} onCheckedChange={(v) => setF({ ...f, authorised: v === true })} className="mt-0.5" />
          <span>I own this application or have explicit permission to test it. This confirmation is recorded with the project.</span>
        </label>
        {err ? <ErrorBox message={err} /> : null}
        <Button type="submit" disabled={busy || !f.authorised}><ShieldCheck />{busy ? "Validating target…" : "Create project"}</Button>
      </form>
    </DialogContent>
  );
}
