import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ChevronRight, Download, ExternalLink, FileText, Globe, Image, Mail } from "lucide-react";
import { useLoad } from "../lib/api.js";
import { cn } from "../lib/utils.js";
import { Badge, Card, CardContent, CardHeader, CardTitle, buttonVariants } from "../components/ui/primitives.js";
import { ErrorBox, LoadingRows, SeverityBadge } from "../components/domain.js";

const FORMATS = [
  { key: "page", label: "Page", icon: <Globe />, root: "Page", file: "page.html", tpl: "repropack.ReportPage", note: "Responsive web report." },
  { key: "email", label: "Email", icon: <Mail />, root: "Email", file: "email.html", tpl: "repropack.IncidentEmail", note: "Operational incident update. Rendered and previewed; ReproPack never sends it." },
  { key: "document", label: "Document", icon: <FileText />, root: "Document", file: "document.html", tpl: "repropack.ReportDocument", note: "Printable handoff, A4 or Letter. Preview shows the PDF\u2019s pages as print HTML." },
  { key: "canvas", label: "Canvas", icon: <Image />, root: "Canvas", file: "card.png", tpl: "repropack.IssueCard", note: "Issue card, 1200×630 at 2×." },
] as const;

export function ReportPage() {
  const { id } = useParams();
  const { data, error, loading } = useLoad<any>(`/api/reports/${id}`);
  const [tab, setTab] = useState<(typeof FORMATS)[number]["key"]>("page");
  if (error) return <ErrorBox message={error} />;
  if (loading || !data) return <LoadingRows rows={10} />;
  const { vm, checks } = data;
  const base = `/api/reports/${id}`;
  const f = FORMATS.find((x) => x.key === tab)!;
  const c = checks[tab];
  const dl = (href: string, label: string) => <a className={buttonVariants({ variant: "outline", size: "sm" })} href={href}><Download />{label}</a>;
  return (
    <>
      <div className="mb-1 flex items-center gap-1 text-xs text-muted-foreground"><Link to="/projects" className="hover:text-foreground">Projects</Link><ChevronRight className="size-3" /><Link to={`/issues/${vm.issue.id}`} className="hover:text-foreground">{vm.issue.shortId}</Link><ChevronRight className="size-3" />Report</div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2"><SeverityBadge s={vm.issue.severity} /><Badge className="font-mono">{vm.reportId}</Badge><Badge>generated {vm.generatedAt}</Badge></div>
          <h1 className="text-xl font-semibold tracking-tight">{vm.issue.title}</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">One canonical record, four Hyper Elements templates, each with its own root. Every format is checked before it is drawn.</p>
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {FORMATS.map((x) => {
          const k = checks[x.key];
          return (
            <button key={x.key} onClick={() => setTab(x.key)} className={cn("rounded-lg border bg-card p-3 text-left shadow-xs transition hover:border-foreground/20 cursor-pointer", tab === x.key && "ring-2 ring-accent/50 border-accent/40")}>
              <div className="flex items-center gap-2 text-[13px] font-medium [&_svg]:size-4">{x.icon}{x.label}<span className="ml-auto">{k.errors === 0 ? <CheckCircle2 className="size-4 text-ok" /> : <AlertTriangle className="size-4 text-sev-critical" />}</span></div>
              <div className="mt-1 font-mono text-[11px] text-muted-foreground">&lt;{x.root}&gt; · {x.tpl}</div>
              <div className="mt-2 text-xs text-muted-foreground">{k.errors} errors · {k.warnings} warnings · {k.notes} notes</div>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px] [&>*]:min-w-0">
        <Card className="overflow-hidden">
          <CardHeader><CardTitle className="flex items-center gap-2 [&_svg]:size-4">{f.icon}{f.label} preview</CardTitle><span className="text-xs text-muted-foreground">{f.note}</span></CardHeader>
          <div className="bg-muted/50 p-3">
            {tab === "canvas" ? (
              <img src={`${base}/card.png`} alt={`Issue card for ${vm.issue.shortId}: ${vm.issue.title}`} className="w-full rounded border bg-white shadow-sm" />
            ) : tab === "document" ? (
              // Hyper Elements' print HTML of the same Document: identical pages to the PDF, previewable in a sandbox.
              <iframe key="doc" title="Document preview (print HTML of the PDF's pages)" src={`${base}/document.html`} sandbox="" className="h-[780px] w-full rounded border bg-neutral-200 shadow-sm" />
            ) : (
              <iframe key={tab} title={`${f.label} preview`} src={`${base}/${f.file}`} sandbox="" className="h-[780px] w-full rounded border bg-white shadow-sm" />
            )}
          </div>
        </Card>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
          <Card className="min-w-0 overflow-hidden">
            <CardHeader><CardTitle>Download</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <a className={buttonVariants({ variant: "outline", size: "sm" })} href={`${base}/page.html`} target="_blank" rel="noreferrer"><ExternalLink />Open page</a>
              {dl(`${base}/email.html?download=1`, "Email HTML")}
              <a className={buttonVariants({ variant: "outline", size: "sm" })} href={`${base}/email.txt`} target="_blank" rel="noreferrer"><FileText />Email text</a>
              {dl(`${base}/document.pdf?download=1`, "PDF A4")}
              {dl(`${base}/document.pdf?download=1&size=letter`, "PDF Letter")}
              {dl(`${base}/card.png?download=1`, "PNG")}
              {dl(`${base}/card.svg?download=1`, "SVG")}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Hyper Elements checks · {f.label}</CardTitle></CardHeader>
            <CardContent className="text-[12.5px]">
              {c.messages.length === 0 ? <p className="flex items-center gap-1.5 text-ok"><CheckCircle2 className="size-3.5" />No diagnostics raised.</p> : <ul className="grid gap-1.5">{c.messages.map((m: string, i: number) => <li key={i} className="break-words font-mono text-[11px] text-muted-foreground">{m}</li>)}</ul>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Record facts</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-1.5 text-[12.5px]">
              {[["Project", vm.project.name], ["Route", vm.affectedRoutes[0] ?? "–"], ["Events", vm.issue.eventCount], ["Evidence", vm.evidence.length], ["Confidence", vm.issue.confidence], ["Users affected", vm.issue.affectedUsers]].map(([k, v]) => <div key={k as string} className="flex justify-between gap-3"><span className="text-muted-foreground">{k}</span><span className="min-w-0 truncate text-right">{v}</span></div>)}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
