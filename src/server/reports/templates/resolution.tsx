import { Column, Text, prop } from "@hyper-elements/react";
import { template } from "@hyper-elements/react/template";
import { SYNTHETIC_EXAMPLE } from "./example.js";
import { SEVERITIES } from "../../../shared/types.js";
import { HANDOFF_RULES, HandoffEmail, ISSUE_ID_PATTERN, analysisSlot } from "./handoff-chrome.js";

export const OUTCOMES = ["fixed-verified", "mitigated", "no-longer-observed"] as const;
export const OUTCOME_LABEL: Record<string, string> = {
  "fixed-verified": "Fixed and verified by a re-scan",
  mitigated: "Mitigated, still under watch",
  "no-longer-observed": "No longer observed",
};

/**
 * Resolution note: announces that an issue is resolved. It cannot be sent without naming the
 * ReproPack scan that verified it (a scan id), and the application only builds one when that scan
 * ran after the issue was last seen and did not observe it. The template enforces the shape of
 * the claim; the server enforces its truth.
 */
export default template({
  id: "repropack.ResolutionNote",
  version: "1.0.0",
  label: "ReproPack resolution note (email)",
  guidance: "Say what changed and how it was verified. 'Fixed' needs the release or commit that fixed it.",
  root: "Email",
  fields: {
    issueId: prop.text({ label: "Issue id", required: true, pattern: ISSUE_ID_PATTERN }),
    issueTitle: prop.text({ label: "Issue title (from the record)", required: true, maxLength: 200 }),
    severity: prop.choice(SEVERITIES, { label: "Severity (from the record)", required: true }),
    issueUrl: prop.link({ label: "Issue in ReproPack", required: true }),
    outcome: prop.choice(OUTCOMES, { label: "Outcome", required: true }),
    fixedIn: prop.text({ label: "Fixed in (release, tag or commit)", maxLength: 40, pattern: "^[A-Za-z0-9._/@+-]{1,40}$" }),
    verifiedByScan: prop.text({ label: "Verifying ReproPack scan id", required: true, pattern: "^scn_[a-f0-9]{16}$" }),
    verifiedOn: prop.date({ label: "Verified on", required: true }),
    author: prop.choice(["engineer", "ai-agent"], { label: "Who wrote the analysis", required: true }),
    previewText: prop.text({ label: "Preview text", required: true, maxLength: 140 }),
    analysis: analysisSlot("What changed, what the verifying scan covered, and what would reopen the issue."),
  },
  rules: HANDOFF_RULES,
  example: {
    issueId: "RP-1",
    issueTitle: SYNTHETIC_EXAMPLE.title,
    severity: "medium",
    issueUrl: SYNTHETIC_EXAMPLE.issueUrl,
    outcome: "no-longer-observed",
    verifiedByScan: "scn_0000000000000000",
    verifiedOn: "2026-01-02",
    author: "engineer",
    previewText: "Synthetic example: RP-1 no longer observed",
    analysis: (
      <Column>
        <Text>Synthetic example. The verifying scan visited both affected routes and did not observe the failed image request.</Text>
      </Column>
    ),
  },
  render(v) {
    return (
      <HandoffEmail
        kind="resolution note"
        templateId="repropack.ResolutionNote 1.0.0"
        previewText={v.previewText}
        issueId={v.issueId}
        issueTitle={v.issueTitle}
        severity={v.severity}
        issueUrl={v.issueUrl}
        author={v.author}
        decisionLabel="Outcome"
        decisionValue={OUTCOME_LABEL[v.outcome]}
        decisionDetail={`Verified by ReproPack scan ${v.verifiedByScan} on ${v.verifiedOn}${v.fixedIn ? ` · fixed in ${v.fixedIn}` : ""}. A new matching event reopens the issue.`}
        analysis={v.analysis}
      />
    );
  },
});
