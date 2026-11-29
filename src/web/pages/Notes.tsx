import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, ClipboardCheck, ExternalLink, MessageSquareText } from "lucide-react";
import { api } from "../lib/api.js";
import { fmtTime } from "../lib/utils.js";
import { Button, Card, CardContent, CardHeader, CardTitle, Dialog, DialogContent, Input, Label, Select } from "../components/ui/primitives.js";
import { ErrorBox } from "../components/domain.js";

const DECISIONS: [string, string][] = [["investigate-now", "Investigate now"], ["schedule-fix", "Schedule a fix"], ["needs-telemetry", "Needs more telemetry"], ["not-reproducible", "Not reproducible"], ["wont-fix", "Won't fix"]];
const OUTCOMES: [string, string][] = [["fixed-verified", "Fixed and verified by a re-scan"], ["mitigated", "Mitigated, still under watch"], ["no-longer-observed", "No longer observed"]];
const label = (list: [string, string][], v: string) => list.find(([k]) => k === v)?.[1] ?? v;

function Refusal({ err }: { err: { error: string; codes?: { code: string; message: string }[] } | null }) {
  if (!err) return null;
  return (
    <div className="grid gap-1">
      <ErrorBox message={err.error} />
      {err.codes?.map((c, i) => <div key={i} className="font-mono text-[11px] text-muted-foreground">{c.code}: {c.message}</div>)}
    </div>
  );
}

async function submit(issueId: string, body: unknown) {
  const res = await fetch(`/api/issues/${issueId}/notes`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw data;
  return data;
}

export function NotesCard({ issue, notes, scans, reload }: { issue: any; notes: any[]; scans: any[]; reload: () => void }) {
  const [open, setOpen] = useState<null | "triage" | "resolution">(null);
  const [err, setErr] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [t, setT] = useState({ decision: "investigate-now", owner: issue.owner ?? "", dueDate: "", analysis: "" });
  const eligible = scans.filter((s) => s.startedAt > issue.lastSeenAt);
  const [r, setR] = useState({ outcome: "no-longer-observed", fixedIn: "", scanId: eligible[0]?.id ?? "", analysis: "" });
  const go = async (body: unknown) => {
    setBusy(true);
    setErr(null);
    try {
      await submit(issue.id, body);
      toast.success("Note created and checked by its template");
      setOpen(null);
      reload();
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <CardHeader><CardTitle>Handoff notes</CardTitle></CardHeader>
      <CardContent className="grid gap-2 text-[13px]">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => { setErr(null); setOpen("triage"); }}><MessageSquareText />Triage note</Button>
          <Button size="sm" variant="outline" onClick={() => { setErr(null); setOpen("resolution"); }}><ClipboardCheck />Resolution note</Button>
        </div>
        {notes.length === 0 ? <p className="text-xs text-muted-foreground">None yet. Notes are emails rendered by guarded Hyper Elements templates; the issue facts are locked from the record.</p> : (
          <ul className="grid gap-1">
            {notes.map((n) => (
              <li key={n.id}>
                <a href={`/api/notes/${n.id}/email.html`} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded px-1 py-1 hover:bg-muted">
                  {n.kind === "resolution" ? <CheckCircle2 className="size-3.5 text-ok" /> : <MessageSquareText className="size-3.5 text-muted-foreground" />}
                  <span className="min-w-0 flex-1 truncate">{label([...DECISIONS, ...OUTCOMES], n.decision)}</span>
                  <span className="text-xs text-muted-foreground">{fmtTime(n.createdAt).slice(5, 16)}</span>
                  <ExternalLink className="size-3 text-muted-foreground" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog open={open === "triage"} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent title={`Triage note for ${issue.shortId}`} description="Rendered by repropack.TriageNote. The issue id, title and severity come from the record; your analysis can only become paragraphs and lists.">
          <div className="grid grid-cols-2 gap-3">
            <Label>Decision<Select label="Decision" value={t.decision} onValueChange={(v) => setT({ ...t, decision: v })} options={DECISIONS.map(([value, l]) => ({ value, label: l }))} className="w-full" /></Label>
            <Label>Due date<Input type="date" value={t.dueDate} onChange={(e) => setT({ ...t, dueDate: e.target.value })} /></Label>
          </div>
          <Label>Owner<Input value={t.owner} maxLength={60} onChange={(e) => setT({ ...t, owner: e.target.value })} placeholder="Team or person" /></Label>
          <Label>Analysis<textarea value={t.analysis} onChange={(e) => setT({ ...t, analysis: e.target.value })} rows={6} maxLength={4000} placeholder={"What the evidence shows, what is unknown, the next step.\n\n- Lines starting with a dash become a list"} className="w-full rounded-md border border-input bg-card px-2.5 py-2 text-[13px] shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40" /></Label>
          <Refusal err={err} />
          <Button disabled={busy || !t.owner || !t.analysis} onClick={() => go({ kind: "triage", decision: t.decision, owner: t.owner, dueDate: t.dueDate, analysis: t.analysis, author: "engineer" })}>{busy ? "Checking…" : "Create triage note"}</Button>
        </DialogContent>
      </Dialog>

      <Dialog open={open === "resolution"} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent title={`Resolution note for ${issue.shortId}`} description="Rendered by repropack.ResolutionNote. ReproPack only accepts it when the cited scan ran after the issue was last seen and did not observe it.">
          {eligible.length === 0 ? <ErrorBox message={`No completed scan has run since ${issue.shortId} was last seen (${fmtTime(issue.lastSeenAt)}). Deploy the fix, run a new scan, then come back.`} /> : null}
          <div className="grid grid-cols-2 gap-3">
            <Label>Outcome<Select label="Outcome" value={r.outcome} onValueChange={(v) => setR({ ...r, outcome: v })} options={OUTCOMES.map(([value, l]) => ({ value, label: l }))} className="w-full" /></Label>
            <Label>Fixed in (release or commit)<Input value={r.fixedIn} maxLength={40} onChange={(e) => setR({ ...r, fixedIn: e.target.value })} placeholder="v1.4.2" /></Label>
          </div>
          <Label>Verifying scan<Select label="Verifying scan" value={r.scanId} onValueChange={(v) => setR({ ...r, scanId: v })} placeholder="Choose a scan" options={scans.map((s) => ({ value: s.id, label: `${fmtTime(s.startedAt)}${s.startedAt > issue.lastSeenAt ? "" : " (before last seen)"}` }))} className="w-full" /></Label>
          <Label>Analysis<textarea value={r.analysis} onChange={(e) => setR({ ...r, analysis: e.target.value })} rows={5} maxLength={4000} placeholder="What changed, what the verifying scan covered, what would reopen the issue." className="w-full rounded-md border border-input bg-card px-2.5 py-2 text-[13px] shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40" /></Label>
          <Refusal err={err} />
          <Button disabled={busy || !r.scanId || !r.analysis} onClick={() => go({ kind: "resolution", outcome: r.outcome, fixedIn: r.fixedIn, scanId: r.scanId, analysis: r.analysis, author: "engineer" })}>{busy ? "Verifying…" : "Verify and create resolution note"}</Button>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
