// Runs the TriageNote guardrail demo against a REAL issue from a REAL scan of the bundled
// synthetic test site, and writes out/agent-demo/REPORT.md. Exits 1 if any guardrail fails.
import { mkdirSync, writeFileSync } from "node:fs";
import { openDb } from "../src/server/db.js";
import { createProject, startScan } from "../src/server/projects.js";
import { runScan } from "../src/server/scanner/scan.js";
import { buildReportViewModel } from "../src/server/reports/build.js";
import { runAgentDemo } from "../src/server/reports/agentDemo.js";
import { startTestSite } from "../fixtures/testSite.js";

const site = await startTestSite();
const db = openDb(":memory:");
const guard = { allowPrivate: true };
const { project } = await createProject(db, { name: "Synthetic fixture site (defective by design)", baseUrl: site.url, environment: "test", authorisationConfirmed: true, targetKind: "test-fixture" }, "agent-demo", guard);
const scanId = startScan(db, project.id, "agent-demo");
await runScan({ db, scanId, dataDir: "out/agent-demo/data", guard });
await site.close();
const issue = db.prepare("SELECT id FROM issues WHERE rule_id = 'uncaught-exception'").get() as { id: string };
const vm = buildReportViewModel(db, issue.id);
const { results, acceptedHtml, allHeld } = await runAgentDemo(vm);
mkdirSync("out/agent-demo", { recursive: true });
if (acceptedHtml) writeFileSync("out/agent-demo/accepted-triage-note.html", acceptedHtml);
const md = [
  "# Agent demo: repropack.TriageNote guardrails",
  "",
  `Run ${new Date().toISOString()} against issue ${vm.issue.shortId} ("${vm.issue.title}") from a real scan of the bundled synthetic test site. The "agent" is this script submitting fixed values; no AI model is called.`,
  "",
  "| Fill | Expected | Result | Codes |",
  "|---|---|---|---|",
  ...results.map((r) => `| ${r.name} | ${r.expect} | ${r.ok ? "held" : "**FAILED**"} | ${r.codes.join(", ") || "none"} |`),
  "",
  allHeld ? `ReproPack note guardrails: ${results.length} of ${results.length} fills behaved as expected.` : "ReproPack note guardrails: FAILED (see the table).",
].join("\n");
writeFileSync("out/agent-demo/REPORT.md", md + "\n");
console.log(md);
process.exit(allHeld ? 0 : 1);
