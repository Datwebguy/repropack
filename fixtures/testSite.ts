/**
 * SYNTHETIC TEST SITE. A deliberately defective site used ONLY by automated tests and the
 * clearly-labelled "test fixture" demo project. It is a real HTTP server that real browsers
 * really load, so the scanner's observations are genuine; only the target is synthetic.
 * Never presented as a customer application.
 */
import http from "node:http";
import type { AddressInfo } from "node:net";

const page = (title: string | null, body: string, head = "") =>
  `<!doctype html><html lang="en"><head>${title === null ? "" : `<title>${title}</title>`}<meta name="viewport" content="width=device-width, initial-scale=1">${head}</head><body>${body}</body></html>`;

export const FIXTURE_ROUTES = {
  home: "/",
  about: "/about",
  pricing: "/pricing",
  missing: "/does-not-exist",
  serverError: "/server-error",
} as const;

export function startTestSite(port = 0): Promise<{ url: string; port: number; close: () => Promise<void>; hits: { method: string; path: string }[]; deployFix: () => void }> {
  const hits: { method: string; path: string }[] = [];
  // deployFix() simulates shipping a fix for the uncaught exception on "/", so a re-scan can verify it.
  const state = { fixed: false };
  const server = http.createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    hits.push({ method: req.method ?? "GET", path });
    const send = (status: number, type: string, body: string) => {
      res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
      res.end(body);
    };
    switch (path) {
      case "/":
        return send(
          200,
          "text/html",
          page(
            "Fixture home",
            `<h1>Fixture home</h1>
             <nav><a href="/about">About</a> <a href="/pricing">Pricing</a> <a href="/does-not-exist">Broken link</a> <a href="/server-error">Server error page</a>
             <a href="/logout">Log out</a> <a href="/deleted-link">Dead link two</a> <a href="https://external.invalid/">External</a></nav>
             <img src="/img/missing.png" width="40" height="40">
             <img src="/img/noalt.png" width="10" height="10">
             <button></button>
             <div style="width:900px;height:20px;background:#ddd">wide block</div>
             <link rel="stylesheet" href="/css/missing.css">
             <script>
               console.error("Synthetic console error: widget 4821 failed to initialise");
               fetch("/api/fail").catch(function(){});
               fetch("/api/mutate", { method: "POST", body: "x" }).catch(function(){});
               ${state.fixed ? "" : `setTimeout(function(){ throw new TypeError("Cannot read properties of undefined (reading 'items')"); }, 50);`}
             </script>`,
          ),
        );
      case "/about":
        return send(
          200,
          "text/html",
          page(
            "About",
            `<h1>About</h1><p><a href="/">Home</a></p>
             <script>console.error("Synthetic console error: widget 9917 failed to initialise");</script>`,
          ),
        );
      case "/pricing":
        return send(200, "text/html", page(null, `<h1>Pricing</h1><p>No title, no description.</p><a href="/about">About</a>`));
      case "/server-error":
        return send(500, "text/html", page("Server error", "<h1>Something went wrong</h1>"));
      case "/api/fail":
        return send(503, "application/json", '{"error":"unavailable"}');
      case "/api/mutate":
        return send(200, "application/json", "{}");
      case "/robots.txt":
        return send(200, "text/plain", "User-agent: *\nDisallow: /private\n");
      case "/private":
        return send(200, "text/html", page("Private", "<h1>Should not be crawled</h1>"));
      default:
        return send(404, "text/html", page("Not found", "<h1>Not found</h1>"));
    }
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      const p = (server.address() as AddressInfo).port;
      resolve({
        url: `http://127.0.0.1:${p}`,
        port: p,
        hits,
        deployFix: () => {
          state.fixed = true;
        },
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await startTestSite(Number(process.env.PORT ?? 4010));
  console.log(`Synthetic test site listening on ${s.url}`);
}
