import { openDb } from "../src/server/db.js";
import { startTestSite } from "../fixtures/testSite.js";
import { createProject, startScan } from "../src/server/projects.js";
import { runScan } from "../src/server/scanner/scan.js";
import { rowToIssue } from "../src/server/issues/store.js";

const site = await startTestSite();
const db = openDb(":memory:");
const guard = { allowPrivate: true };
const { project } = await createProject(db, { name: "Fixture", baseUrl: site.url, authorisationConfirmed: true, targetKind: "test-fixture" }, "tester", guard);
const scanId = startScan(db, project.id, "tester");
await runScan({ db, scanId, dataDir: "/tmp/rp-try", guard });
const scan = db.prepare("SELECT status, error, coverage, limitations FROM scans WHERE id=?").get(scanId) as any;
console.log(scan.status, scan.error, scan.coverage);
for (const r of db.prepare("SELECT * FROM issues ORDER BY severity").all()) { const i = rowToIssue(r); console.log(i.shortId, i.severity, i.confidence, i.eventCount, i.title, i.affectedRoutes); }
console.log("hits", site.hits.filter(h => h.method !== "GET" && h.method !== "HEAD"), site.hits.map(h=>h.path).join(" "));
await site.close();
