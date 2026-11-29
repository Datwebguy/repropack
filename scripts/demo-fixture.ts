// Seeds a LOCAL DEMO with real scans of the synthetic test fixtures. Every scan, request and telemetry
// record below is genuinely produced by real traffic; only the target sites are synthetic, and the
// projects are marked "test fixture" in the product. Requires the server to be running with
// REPROPACK_ALLOW_PRIVATE_TARGETS=1 (the fixtures live on loopback).
import { chromium } from "playwright-core";
import { startTestSite } from "../fixtures/testSite.js";
import { startInstrumentedSite } from "../fixtures/testSiteWithTelemetry.js";

const api = process.env.REPROPACK_URL ?? "http://127.0.0.1:8787";
const password = process.env.REPROPACK_ADMIN_PASSWORD ?? "";
let cookie = "";
const call = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(api + path, { method, headers: { "content-type": "application/json", cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (path === "/api/auth/login") cookie = r.headers.get("set-cookie")!.split(";")[0]!;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(j)}`);
  return j as any;
};
await call("POST", "/api/auth/login", { password });

const fixture = await startTestSite(4010);
const fx = await call("POST", "/api/projects", { name: "Synthetic fixture site (defective by design)", baseUrl: fixture.url, environment: "test", authorisationConfirmed: true, targetKind: "test-fixture" });
const scan1 = await call("POST", `/api/projects/${fx.project.id}/scans`);
console.log("scanning", scan1.id);
for (;;) {
  const s = await call("GET", `/api/scans/${scan1.id}`);
  if (!["queued", "running"].includes(s.status)) { console.log("scan", s.status, s.error ?? ""); break; }
  await new Promise((r) => setTimeout(r, 1000));
}

// Second project: instrumented fixture with the real SDK and a real OTLP exporter.
const probe = await call("POST", "/api/projects", { name: "Synthetic instrumented fixture", baseUrl: "http://127.0.0.1:4011", environment: "test", authorisationConfirmed: true, targetKind: "test-fixture" });
const inst = await startInstrumentedSite({ port: 4011, reproPackUrl: api, ingestKey: probe.ingestKey });
const browser = await chromium.launch();
for (let n = 0; n < 3; n++) {
  const ctx = await browser.newContext(); // a fresh anonymous browser session each time
  const page = await ctx.newPage();
  await page.goto(inst.url);
  await page.waitForTimeout(2500);
  await ctx.close();
}
await browser.close();
console.log("telemetry-generating browser sessions done");
const scan2 = await call("POST", `/api/projects/${probe.project.id}/scans`);
for (;;) {
  const s = await call("GET", `/api/scans/${scan2.id}`);
  if (!["queued", "running"].includes(s.status)) break;
  await new Promise((r) => setTimeout(r, 1000));
}
console.log("Demo seeded. Fixtures stay up on :4010 and :4011; Ctrl+C to stop.");
await new Promise(() => undefined);
void inst;
