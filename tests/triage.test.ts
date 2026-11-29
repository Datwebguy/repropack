import { afterAll, beforeAll, describe, expect, it } from "vitest";
import TriageNote from "../src/server/reports/templates/triage.js";
import { runAgentDemo } from "../src/server/reports/agentDemo.js";
import { buildReportViewModel } from "../src/server/reports/build.js";
import { scanFixture } from "./helpers.js";

let ctx: Awaited<ReturnType<typeof scanFixture>>;
beforeAll(async () => {
  ctx = await scanFixture();
});
afterAll(async () => ctx.site.close());

describe("repropack.TriageNote guardrails", () => {
  it("has a valid example and an Email root", () => {
    expect(TriageNote.root).toBe("Email");
    expect(TriageNote.check(TriageNote.example as never).valid).toBe(true);
  });
  it("accepts a fill within the rules and refuses each violation with its exact code", async () => {
    const issue = ctx.db.prepare("SELECT id FROM issues WHERE rule_id = 'uncaught-exception'").get() as { id: string };
    const { results, acceptedHtml, allHeld } = await runAgentDemo(buildReportViewModel(ctx.db, issue.id));
    for (const r of results) expect(r.ok, `${r.name}: got ${r.codes.join(",")}`).toBe(true);
    expect(allHeld).toBe(true);
    expect(results).toHaveLength(13);
    expect(acceptedHtml).toContain("Written by an AI agent");
  });
});
