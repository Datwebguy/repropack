import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import { validateTarget, type GuardOptions } from "../security/ssrf.js";

export const USER_AGENT = "ReproPackScanner/0.1 (+authorised diagnostic scan; non-destructive; GET/HEAD only)";

export interface FetchResult {
  status: number;
  headers: Record<string, string>;
  finalUrl: string;
  redirects: string[];
  bytes: number;
  body: string | null;
}

/**
 * A fetch that cannot be turned against internal networks: every hop (including
 * redirects) is validated, and the socket is pinned to the validated address so
 * a second DNS answer cannot rebind it. Reads at most `maxBytes`.
 */
export async function guardedFetch(
  url: string,
  opts: { method?: "GET" | "HEAD"; timeoutMs?: number; maxBytes?: number; maxRedirects?: number; guard?: GuardOptions; readBody?: boolean } = {},
): Promise<FetchResult> {
  const { method = "GET", timeoutMs = 10_000, maxBytes = 512 * 1024, maxRedirects = 5, guard = {}, readBody = false } = opts;
  const redirects: string[] = [];
  let current = url;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const target = await validateTarget(current, guard);
    const res = await once(target.url, target.addresses[0]!, method, timeoutMs, maxBytes, readBody);
    const loc = res.headers.location;
    if (res.status >= 300 && res.status < 400 && loc) {
      redirects.push(current);
      current = new URL(loc, current).toString();
      continue;
    }
    return { ...res, finalUrl: current, redirects };
  }
  throw new Error(`Too many redirects (> ${maxRedirects}).`);
}

function once(url: URL, address: string, method: string, timeoutMs: number, maxBytes: number, readBody: boolean) {
  return new Promise<{ status: number; headers: Record<string, string>; bytes: number; body: string | null }>((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(
      url,
      {
        method,
        timeout: timeoutMs,
        headers: { "user-agent": USER_AGENT, accept: "text/html,*/*;q=0.8" },
        // Pin the connection to the address that passed validation.
        lookup: (_h, _o, cb) => (cb as any)(null, address, isIP(address)),
      },
      (res) => {
        let bytes = 0;
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => {
          bytes += c.length;
          if (readBody && bytes <= maxBytes) chunks.push(c);
          if (bytes > maxBytes) res.destroy();
        });
        const done = () =>
          resolve({
            status: res.statusCode ?? 0,
            headers: Object.fromEntries(Object.entries(res.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(", ") : String(v ?? "")])),
            bytes,
            body: readBody ? Buffer.concat(chunks).toString("utf8") : null,
          });
        res.on("end", done);
        res.on("close", done);
        res.on("error", done);
      },
    );
    req.on("timeout", () => req.destroy(new Error(`Timed out after ${timeoutMs} ms`)));
    req.on("error", reject);
    req.end();
  });
}

/** Minimal robots.txt parsing for the `*` and ReproPack agents: returns Disallow prefixes. */
export function parseRobots(text: string): string[] {
  const disallow: string[] = [];
  let applies = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1]!.toLowerCase();
    const val = m[2]!.trim();
    if (key === "user-agent") applies = val === "*" || /reproPack/i.test(val);
    else if (key === "disallow" && applies && val) disallow.push(val);
  }
  return disallow;
}

export const robotsAllows = (disallow: string[], pathname: string) => !disallow.some((d) => pathname.startsWith(d.replace(/\*.*$/, "")));
