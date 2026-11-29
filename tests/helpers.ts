import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../src/server/db.js";
import { createProject, startScan } from "../src/server/projects.js";
import { runScan } from "../src/server/scanner/scan.js";
import { startTestSite } from "../fixtures/testSite.js";

export const GUARD = { allowPrivate: true };

export async function scanFixture(config?: Record<string, unknown>) {
  const site = await startTestSite();
  const db = openDb(":memory:");
  const dataDir = mkdtempSync(join(tmpdir(), "rp-test-"));
  const { project, ingestKey } = await createProject(db, { name: "Test fixture project", baseUrl: site.url, authorisationConfirmed: true, targetKind: "test-fixture", scanConfig: config as any }, "tester", GUARD);
  const scanId = startScan(db, project.id, "tester");
  await runScan({ db, scanId, dataDir, guard: GUARD });
  return { site, db, dataDir, project, ingestKey, scanId };
}
