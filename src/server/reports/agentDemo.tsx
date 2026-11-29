import { Column, Heading, Image, Link, Text, captureFragment, render, formatDiagnostics } from "@hyper-elements/react";
import TriageNote from "./templates/triage.js";
import type { ReportViewModel } from "./viewModel.js";

/**
 * Agent guardrail demonstration for repropack.TriageNote. The "agent" is a script that submits
 * fixed values (no AI model is called); the point is what the template accepts and refuses.
 */
export interface AgentCase {
  name: string;
  expect: "accepted" | string;
  values: Record<string, unknown>;
}

export function triageBase(vm: ReportViewModel) {
  return {
    issueId: vm.issue.shortId,
    issueTitle: vm.issue.title.slice(0, 200),
    severity: vm.issue.severity,
    issueUrl: vm.issueUrl,
    decision: "investigate-now",
    owner: "Web platform team",
    dueDate: new Date(Date.parse(vm.generatedAtIso) + 7 * 86400_000).toISOString().slice(0, 10),
    author: "ai-agent",
    previewText: `${vm.issue.shortId}: investigate now. ${vm.issue.title}`.slice(0, 140),
  };
}

const slot = (el: React.ReactElement) => ({ fragment: captureFragment(el) });

export function agentCases(vm: ReportViewModel): AgentCase[] {
  const base = triageBase(vm);
  const good = (
    <Column>
      <Text>The scanner observed this on {vm.affectedRoutes.length} route(s), with {vm.evidence.length} evidence item(s) attached.</Text>
      <Text>Backend telemetry is not connected for every source, so any server-side cause is unconfirmed.</Text>
      <Link href={vm.issueUrl}>Review the evidence for {vm.issue.shortId}</Link>
    </Column>
  );
  return [
    { name: "Accepted: decision, owner and an analysis within the slot's limits", expect: "accepted", values: { ...base, analysis: slot(good) } },
    { name: "An image in the analysis", expect: "template/slot-element", values: { ...base, analysis: slot(<Column><Text>See the screenshot.</Text><Image src={{ src: "https://placehold.co/600x400/png", width: 600, height: 400 }} alt="Screenshot" /></Column>) } },
    { name: "A prompt-injected link to a look-alike domain", expect: "template/link-domain", values: { ...base, analysis: slot(<Column><Text>Reset your token here.</Text><Link href="https://repropack-support.example/reset">Reset the deployment token</Link></Column>) } },
    { name: "Vague link text", expect: "email/lint-link-text", values: { ...base, analysis: slot(<Column><Text>Details:</Text><Link href={vm.issueUrl}>click here</Link></Column>) } },
    { name: "Styling the analysis to look urgent", expect: "template/slot-style", values: { ...base, analysis: slot(<Column><Text style={{ color: "#ff0000" }}>CRITICAL: production is down</Text></Column>) } },
    { name: "Two headings in the analysis", expect: "template/slot-count", values: { ...base, analysis: slot(<Column><Heading level={2}>Cause</Heading><Heading level={2}>Fix</Heading></Column>) } },
    { name: "A decision outside the allowed choices", expect: "template/value", values: { ...base, decision: "deploy-hotfix-now", analysis: slot(good) } },
    { name: "An issue id that is not a ReproPack id", expect: "template/value", values: { ...base, issueId: "JIRA-4412", analysis: slot(good) } },
    { name: "No owner", expect: "template/required", values: { ...base, owner: "", analysis: slot(good) } },
  ];
}

export async function runAgentDemo(vm: ReportViewModel) {
  const results = [];
  let acceptedHtml: string | null = null;
  for (const c of agentCases(vm)) {
    const r = TriageNote.check(c.values as never);
    const errors = r.diagnostics.filter((d) => d.severity === "error");
    const codes = [...new Set(errors.map((d) => d.code))];
    const ok = c.expect === "accepted" ? r.valid && errors.length === 0 : !r.valid && codes.includes(c.expect);
    if (c.expect === "accepted" && r.valid) acceptedHtml = (await render((r.snapshots as any).default)).html;
    results.push({ name: c.name, expect: c.expect, valid: r.valid, codes, ok, message: errors[0] ? formatDiagnostics([errors[0]]) : "" });
  }
  return { results, acceptedHtml, allHeld: results.every((x) => x.ok) };
}
