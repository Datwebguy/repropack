import { createHash } from "node:crypto";

/** Redaction helpers. Query strings and known secret shapes are scrubbed before storage. */

const SECRET_KEY = /(pass(word)?|pwd|secret|token|auth|session|cookie|key|credential|bearer|signature|sig|jwt|otp|ssn|card|cvv|email|phone)/i;

/** Removes the query string and fragment values; keeps parameter names so the shape remains diagnosable. */
export function scrubUrl(input: string): { url: string; scrubbed: boolean } {
  try {
    const u = new URL(input);
    let scrubbed = false;
    if (u.username || u.password) {
      u.username = "";
      u.password = "";
      scrubbed = true;
    }
    for (const key of [...u.searchParams.keys()]) {
      u.searchParams.set(key, "[redacted]");
      scrubbed = true;
    }
    if (u.hash && u.hash.length > 1) {
      u.hash = "#[redacted]";
      scrubbed = true;
    }
    return { url: u.toString().replace(/%5Bredacted%5D/gi, "[redacted]"), scrubbed };
  } catch {
    return { url: input.slice(0, 300), scrubbed: false };
  }
}

const PATTERNS: [RegExp, string][] = [
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [redacted]"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, "[redacted-jwt]"],
  [/\b(sk|pk|ghp|gho|ghs|xox[abp]|AKIA)[-_A-Za-z0-9]{12,}/g, "[redacted-key]"],
  [/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, "[redacted-email]"],
  [/\b(?:\d[ -]?){13,19}\b/g, "[redacted-number]"],
  [/((?:password|passwd|pwd|secret|token|api[_-]?key|authorization)\s*[=:]\s*)[^\s,;&"']+/gi, "$1[redacted]"],
];

/** Scrubs secret-like substrings from free text (console messages, error messages). Returns whether anything changed. */
export function scrubText(text: string, max = 1200): { text: string; redacted: boolean } {
  let out = text.length > max ? `${text.slice(0, max)}… [truncated]` : text;
  let redacted = false;
  for (const [re, rep] of PATTERNS) {
    const next = out.replace(re, rep);
    if (next !== out) redacted = true;
    out = next;
  }
  // URLs embedded in text.
  out = out.replace(/https?:\/\/[^\s"'<>)]+/g, (m) => {
    const s = scrubUrl(m);
    if (s.scrubbed) redacted = true;
    return s.url;
  });
  return { text: out, redacted };
}

/** Keeps only an allowlist of response header names; values are scrubbed. */
export const SAFE_RESPONSE_HEADERS = ["content-type", "content-length", "cache-control", "server", "x-request-id", "x-trace-id", "traceparent", "retry-after", "location", "date"];
export function safeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    const key = k.toLowerCase();
    if (!SAFE_RESPONSE_HEADERS.includes(key) || SECRET_KEY.test(key)) continue;
    out[key] = key === "location" ? scrubUrl(v).url : scrubText(v, 200).text;
  }
  return out;
}

export const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");

/** Route = path only, never query or host. */
export function routeOf(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname || "/";
  } catch {
    return "/";
  }
}
