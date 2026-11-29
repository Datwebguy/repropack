import { z } from "zod";
import type { DB } from "../db.js";
import { insertEvent, insertEvidence } from "../issues/store.js";
import { fingerprint, normaliseMessage } from "../issues/rules.js";
import { processEvents } from "../issues/engine.js";
import { scrubText } from "../security/redact.js";
import type { DiagnosticEvent } from "../../shared/types.js";

const sdkEvent = z.object({
  type: z.enum(["error", "unhandledrejection", "request-failed"]),
  name: z.string().max(80).optional(),
  message: z.string().max(600).optional(),
  stackTop: z.string().max(600).nullish(),
  route: z.string().max(300).default("/"),
  sessionId: z.string().max(64).optional(),
  timestamp: z.string().max(40).optional(),
  request: z.object({ method: z.string().max(10), path: z.string().max(300), status: z.number().int().min(0).max(999) }).optional(),
});
export const sdkPayload = z.object({ events: z.array(sdkEvent).min(1).max(20), sdk: z.string().max(40).optional(), userAgent: z.string().max(160).optional() });

const safeTimestamp = (t?: string) => {
  const ms = t ? Date.parse(t) : NaN;
  const now = Date.now();
  // Accept the SDK's clock only within a sane window; otherwise use the server's receive time (recorded as such).
  return Number.isFinite(ms) && Math.abs(ms - now) < 24 * 3600_000 ? new Date(ms).toISOString() : new Date(now).toISOString();
};
const routeOnly = (r: string) => {
  try {
    return new URL(r, "http://x").pathname;
  } catch {
    return "/";
  }
};

export function ingestFrontend(db: DB, project: { id: string; environment: string }, payload: z.infer<typeof sdkPayload>): number {
  let n = 0;
  for (const e of payload.events) {
    const route = routeOnly(e.route);
    const ts = safeTimestamp(e.timestamp);
    const msg = scrubText(e.message ?? "", 300);
    const common = { projectId: project.id, scanId: null, source: "frontend-sdk" as const, timestamp: ts, environment: project.environment, route, url: null, detection: "measured" as const, traceId: null, sessionId: e.sessionId ?? null };
    let ev: Omit<DiagnosticEvent, "id">;
    let kind: "console" | "network" = "console";
    let data: Record<string, unknown>;
    if (e.type === "request-failed" && e.request) {
      const path = routeOnly(e.request.path);
      ev = { ...common, category: "network-failure", ruleId: "sdk-failed-request", fingerprint: fingerprint("network-failure", "sdk-failed-request", `${e.request.method}|${path}|${e.request.status}`), message: `${e.request.method} ${path} ${e.request.status || "network error"}`, metadata: { method: e.request.method, path, url: path, status: e.request.status, source: "sdk", error: msg.text || null } };
      kind = "network";
      data = { method: e.request.method, path, status: e.request.status, error: msg.text || null };
    } else {
      const isRej = e.type === "unhandledrejection";
      const name = (e.name ?? "Error").slice(0, 60);
      // Browsers prefix window.onerror messages ("Uncaught TypeError: ..."); strip that so the same error
      // fingerprints identically whether the scanner or the SDK observed it.
      const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      msg.text = msg.text.replace(/^Uncaught\s+(\(in promise\)\s+)?/i, "").replace(new RegExp(`^${esc}:\\s*`), "");
      ev = {
        ...common,
        category: "frontend-runtime",
        ruleId: isRej ? "unhandled-rejection" : "uncaught-exception",
        fingerprint: fingerprint("frontend-runtime", isRej ? "unhandled-rejection" : "uncaught-exception", isRej ? normaliseMessage(msg.text) : `${name}|${normaliseMessage(msg.text)}`),
        message: `${name}: ${msg.text}`,
        metadata: { name, message: msg.text, stackTop: e.stackTop ? scrubText(e.stackTop, 300).text : null, source: "sdk" },
      };
      data = { name, message: msg.text, stackTop: e.stackTop ? scrubText(e.stackTop, 300).text : null };
    }
    const id = insertEvent(db, ev);
    insertEvidence(db, {
      projectId: project.id,
      scanId: null,
      eventId: id,
      kind: kind === "network" ? "sdk-event" : "sdk-event",
      source: "frontend-sdk",
      method: `repropack-js SDK (${payload.sdk ?? "unknown version"}) in the user's browser`,
      capturedAt: ts,
      url: route,
      title: kind === "network" ? "Failed request reported by the frontend SDK" : "Error reported by the frontend SDK",
      mimeType: "application/json",
      data: { ...data, route, sessionId: e.sessionId ?? null, userAgent: payload.userAgent ?? null },
      storageRef: null,
      sha256: null,
      redactionState: msg.redacted ? "redacted" : "query-scrubbed",
    });
    n += 1;
  }
  processEvents(db, project.id);
  return n;
}

// ---------------------------------------------------------------- OTLP/JSON

type KV = { key: string; value?: Record<string, any> };
const attr = (attrs: KV[] | undefined, ...keys: string[]) => {
  for (const k of keys) {
    const a = attrs?.find((x) => x.key === k);
    if (a?.value) {
      const v = a.value;
      return (v.stringValue ?? v.intValue ?? v.doubleValue ?? v.boolValue) as string | number | boolean | undefined;
    }
  }
  return undefined;
};
const nanoToIso = (n: string | number | undefined) => {
  if (n === undefined) return new Date().toISOString();
  const ms = Number(BigInt(String(n)) / 1_000_000n);
  return Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : new Date().toISOString();
};
const pathOfAttr = (a: KV[] | undefined) => {
  const p = (attr(a, "url.path", "http.target", "http.route") as string | undefined) ?? "/";
  return routeOnly(String(p).split("?")[0]!);
};

/** Accepts OTLP/HTTP JSON `ExportTraceServiceRequest`. Only error spans become events; nothing else is stored. */
export function ingestOtlpTraces(db: DB, project: { id: string; environment: string }, body: any): { accepted: number; ignored: number } {
  let accepted = 0;
  let ignored = 0;
  for (const rs of body?.resourceSpans ?? []) {
    const service = String(attr(rs.resource?.attributes, "service.name") ?? "unknown-service").slice(0, 80);
    for (const ss of rs.scopeSpans ?? []) {
      for (const sp of ss.spans ?? []) {
        const code = sp.status?.code;
        const httpStatus = Number(attr(sp.attributes, "http.response.status_code", "http.status_code") ?? 0);
        const isError = code === 2 || code === "STATUS_CODE_ERROR" || httpStatus >= 500;
        if (!isError) {
          ignored += 1;
          continue;
        }
        const route = pathOfAttr(sp.attributes);
        const name = String(sp.name ?? "span").slice(0, 120);
        const msg = scrubText(String(sp.status?.message ?? attr(sp.attributes, "exception.message") ?? ""), 300).text;
        const ts = nanoToIso(sp.startTimeUnixNano);
        const id = insertEvent(db, {
          projectId: project.id,
          scanId: null,
          source: "otlp-trace",
          category: "backend-error",
          ruleId: "backend-error-span",
          timestamp: ts,
          environment: project.environment,
          route,
          url: route,
          fingerprint: fingerprint("backend-error", "backend-error-span", `${service}|${name}|${httpStatus || code}`),
          message: `${service}: ${name} failed`,
          detection: "measured",
          traceId: sp.traceId ? String(sp.traceId).slice(0, 64) : null,
          sessionId: null,
          metadata: { spanName: name, service, httpStatus: httpStatus || null, statusMessage: msg || null, url: route, durationMs: sp.endTimeUnixNano ? Number((BigInt(sp.endTimeUnixNano) - BigInt(sp.startTimeUnixNano)) / 1_000_000n) : null },
        });
        insertEvidence(db, {
          projectId: project.id,
          scanId: null,
          eventId: id,
          kind: "otlp-span",
          source: "otlp-trace",
          method: "OTLP/HTTP JSON export received at /v1/traces",
          capturedAt: ts,
          url: route,
          title: `Error span "${name}" from ${service}`,
          mimeType: "application/json",
          data: { traceId: sp.traceId ?? null, spanId: sp.spanId ?? null, name, service, statusCode: code, statusMessage: msg || null, httpStatus: httpStatus || null, path: route, note: "Only an allowlist of span fields is stored; attributes and events are discarded." },
          storageRef: null,
          sha256: null,
          redactionState: "redacted",
        });
        accepted += 1;
      }
    }
  }
  if (accepted) processEvents(db, project.id);
  return { accepted, ignored };
}

/** Accepts OTLP/HTTP JSON `ExportLogsServiceRequest`. Only ERROR (>= 17) records become events. */
export function ingestOtlpLogs(db: DB, project: { id: string; environment: string }, body: any): { accepted: number; ignored: number } {
  let accepted = 0;
  let ignored = 0;
  for (const rl of body?.resourceLogs ?? []) {
    const service = String(attr(rl.resource?.attributes, "service.name") ?? "unknown-service").slice(0, 80);
    for (const sl of rl.scopeLogs ?? []) {
      for (const lr of sl.logRecords ?? []) {
        if (Number(lr.severityNumber ?? 0) < 17) {
          ignored += 1;
          continue;
        }
        const text = scrubText(String(lr.body?.stringValue ?? ""), 400);
        const route = pathOfAttr(lr.attributes);
        const ts = nanoToIso(lr.timeUnixNano);
        const id = insertEvent(db, {
          projectId: project.id,
          scanId: null,
          source: "otlp-log",
          category: "backend-error",
          ruleId: "backend-error-log",
          timestamp: ts,
          environment: project.environment,
          route,
          url: route,
          fingerprint: fingerprint("backend-error", "backend-error-log", `${service}|${normaliseMessage(text.text)}`),
          message: `${service}: ${text.text}`,
          detection: "measured",
          traceId: lr.traceId ? String(lr.traceId).slice(0, 64) : null,
          sessionId: null,
          metadata: { service, body: text.text, severityText: lr.severityText ?? "ERROR", url: route },
        });
        insertEvidence(db, {
          projectId: project.id,
          scanId: null,
          eventId: id,
          kind: "otlp-log",
          source: "otlp-log",
          method: "OTLP/HTTP JSON export received at /v1/logs",
          capturedAt: ts,
          url: route,
          title: `Error log from ${service}`,
          mimeType: "application/json",
          data: { service, severityText: lr.severityText ?? null, severityNumber: lr.severityNumber, body: text.text, traceId: lr.traceId ?? null, note: "Only the body, severity and trace id are stored; log attributes are discarded." },
          storageRef: null,
          sha256: null,
          redactionState: text.redacted ? "redacted" : "none-needed",
        });
        accepted += 1;
      }
    }
  }
  if (accepted) processEvents(db, project.id);
  return { accepted, ignored };
}
