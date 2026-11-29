/**
 * Extends the synthetic test site for the demo: the page loads the real ReproPack SDK, and
 * the "backend" exports a genuine OTLP/HTTP JSON error span when /api/fail returns 503.
 * Everything is produced by real HTTP traffic from this synthetic target and is labelled
 * as a test fixture in the product.
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import { randomBytes } from "node:crypto";

export async function startInstrumentedSite(opts: { port: number; reproPackUrl: string; ingestKey: string }) {
  const server = http.createServer(async (req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    const send = (status: number, type: string, body: string) => {
      res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
      res.end(body);
    };
    if (path === "/") {
      return send(
        200,
        "text/html",
        `<!doctype html><html lang="en"><head><title>Instrumented fixture</title><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="Synthetic test site with the ReproPack SDK installed"></head>
         <body><main><h1>Instrumented fixture</h1><p>Synthetic test site. It calls a failing API and throws an error.</p></main>
         <script src="${opts.reproPackUrl}/sdk/repropack.js" data-key="${opts.ingestKey}" defer></script>
         <script>
           window.addEventListener("load", function () {
             fetch("/api/orders").then(function (r) { return r.json(); });
             setTimeout(function () { throw new TypeError("Cannot read properties of undefined (reading 'orders')"); }, 100);
           });
         </script></body></html>`,
      );
    }
    if (path === "/api/orders") {
      const trace = randomBytes(16).toString("hex");
      const span = randomBytes(8).toString("hex");
      const now = BigInt(Date.now()) * 1_000_000n;
      // The site's "backend" reports its own failure through OTLP/HTTP JSON, as an instrumented service would.
      await fetch(`${opts.reproPackUrl}/v1/traces`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-repropack-key": opts.ingestKey },
        body: JSON.stringify({
          resourceSpans: [{ resource: { attributes: [{ key: "service.name", value: { stringValue: "orders-api (synthetic fixture)" } }] }, scopeSpans: [{ spans: [{ traceId: trace, spanId: span, name: "GET /api/orders", startTimeUnixNano: String(now - 80_000_000n), endTimeUnixNano: String(now), status: { code: 2, message: "upstream database unavailable" }, attributes: [{ key: "http.route", value: { stringValue: "/api/orders" } }, { key: "http.response.status_code", value: { intValue: 503 } }] }] }] }],
        }),
      }).catch(() => undefined);
      return send(503, "application/json", '{"error":"unavailable"}');
    }
    return send(404, "text/plain", "not found");
  });
  return new Promise<{ url: string; close: () => Promise<void> }>((resolve) =>
    server.listen(opts.port, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => new Promise<void>((r) => server.close(() => r())) })),
  );
}
