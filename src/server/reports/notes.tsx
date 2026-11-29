import { Column, List, ListItem, Text, captureFragment, render } from "@hyper-elements/react";
import { z } from "zod";
import type { DB } from "../db.js";
import { audit } from "../issues/engine.js";
import { newId } from "../issues/store.js";
import TriageNote, { DECISIONS } from "./templates/triage.js";
import ResolutionNote, { OUTCOMES } from "./templates/resolution.js";
import { buildReportViewModel } from "./build.js";

/**
 * Handoff notes as a product feature. The writer (an engineer in the UI, or an agent through the
 * API) supplies a decision and plain-text analysis; ReproPack locks the issue facts from the record,
 * turns the text into allowed elements only, and lets the template's check() decide. A resolution
 * is additionally verified against the database: the cited scan must have run after the issue was
 * last seen and must not have observed it.
 */

export const noteInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("triage"), decision: z.enum(DECISIONS), owner: z.string().max(60), dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")), analysis: z.string().min(1).max(4000), author: z.enum(["engineer", "ai-agent"]).default("engineer") }),
  z.object({ kind: z.literal("resolution"), outcome: z.enum(OUTCOMES), fixedIn: z.string().max(40).optional().or(z.literal("")), scanId: z.string().max(40), analysis: z.string().min(1).max(4000), author: z.enum(["engineer", "ai-agent"]).default("engineer") }),
]);
export type NoteInput = z.infer<typeof noteInput>;

export class NoteRefused extends Error {
  constructor(message: string, public codes: { code: string; message: string; path?: string }[] = []) {
    super(message);
  }
}

/** Plain text to allowed elements: blank lines separate paragraphs; lines starting "- " become a list. */
export function analysisFromText(text: string) {
  const blocks = text.replace(/\r/g, "").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).slice(0, 12);
  return (
    <Column>
      {blocks.map((b, i) => {
        const lines = b.split("\n").map((l) => l.trim());
        if (lines.every((l) => /^[-*] /.test(l))) return <List key={i}>{lines.map((l, j) => <ListItem key={j}>{l.replace(/^[-*] /, "")}</ListItem>)}</List>;
        return <Text key={i}>{lines.join(" ")}</Text>;
      })}
    </Column>
  );
}

export function verifyResolutionScan(db: DB, issueId: string, scanId: string) {
  const issue = db.prepare("SELECT project_id, last_seen_at, short_id FROM issues WHERE id = ?").get(issueId) as any;
  const scan = db.prepare("SELECT id, project_id, status, started_at FROM scans WHERE id = ?").get(scanId) as any;
  if (!scan || scan.project_id !== issue.project_id) throw new NoteRefused(`Scan ${scanId} is not a scan of this project.`);
  if (scan.status !== "completed") throw new NoteRefused(`Scan ${scanId} did not complete (status: ${scan.status}).`);
  if (!(scan.started_at > issue.last_seen_at)) throw new NoteRefused(`Scan ${scanId} started before ${issue.short_id} was last seen (${issue.last_seen_at}); it cannot verify a fix. Run a new scan.`);
  const seen = (db.prepare("SELECT COUNT(*) c FROM events WHERE issue_id = ? AND scan_id = ?").get(issueId, scanId) as any).c;
  if (seen > 0) throw new NoteRefused(`Scan ${scanId} still observed ${issue.short_id} (${seen} event(s)). It is not resolved.`);
  return scan as { id: string; started_at: string };
}

export async function createNote(db: DB, issueId: string, input: NoteInput, actor: string) {
  const vm = buildReportViewModel(db, issueId);
  const common = {
    issueId: vm.issue.shortId,
    issueTitle: vm.issue.title.slice(0, 200),
    severity: vm.issue.severity,
    issueUrl: vm.issueUrl,
    author: input.author,
    analysis: { fragment: captureFragment(analysisFromText(input.analysis)) },
  };
  let checked;
  if (input.kind === "triage") {
    checked = TriageNote.check({
      ...common,
      decision: input.decision,
      owner: input.owner,
      ...(input.dueDate ? { dueDate: input.dueDate } : {}),
      previewText: `${vm.issue.shortId} triage: ${input.decision.replace(/-/g, " ")}. ${vm.issue.title}`.slice(0, 140),
    } as never);
  } else {
    const scan = verifyResolutionScan(db, issueId, input.scanId);
    if (input.outcome === "fixed-verified" && !input.fixedIn) throw new NoteRefused("'Fixed and verified' needs the release, tag or commit that fixed it.");
    checked = ResolutionNote.check({
      ...common,
      outcome: input.outcome,
      ...(input.fixedIn ? { fixedIn: input.fixedIn } : {}),
      verifiedByScan: scan.id,
      verifiedOn: scan.started_at.slice(0, 10),
      previewText: `${vm.issue.shortId} ${input.outcome.replace(/-/g, " ")}, verified by scan ${scan.id}`.slice(0, 140),
    } as never);
  }
  const errors = checked.diagnostics.filter((d) => d.severity === "error");
  if (!checked.valid || errors.length) throw new NoteRefused("The note does not pass its template's rules.", errors.map((d) => ({ code: d.code, message: d.message, path: d.path })));
  const { html, text } = await render((checked.snapshots as any).default);
  const id = newId("note");
  db.prepare("INSERT INTO notes (id, issue_id, kind, author, decision, created_at, html, text, template) VALUES (?,?,?,?,?,?,?,?,?)").run(id, issueId, input.kind, input.author, input.kind === "triage" ? input.decision : input.outcome, new Date().toISOString(), html, text, input.kind === "triage" ? "repropack.TriageNote" : "repropack.ResolutionNote");
  if (input.kind === "triage" && input.owner) db.prepare("UPDATE issues SET owner = ?, status = CASE WHEN status = 'open' THEN 'investigating' ELSE status END, updated_at = ? WHERE id = ?").run(input.owner, new Date().toISOString(), issueId);
  if (input.kind === "resolution" && input.outcome !== "mitigated") db.prepare("UPDATE issues SET status = 'resolved', updated_at = ? WHERE id = ?").run(new Date().toISOString(), issueId);
  audit(db, actor, `note.${input.kind}`, issueId, `${id} by ${input.author}`);
  return { id, warnings: checked.diagnostics.filter((d) => d.severity === "warning").map((d) => `${d.code}: ${d.message}`) };
}
