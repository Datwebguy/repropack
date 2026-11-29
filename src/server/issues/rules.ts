import type { Category, Severity } from "../../shared/types.js";
import { createHash } from "node:crypto";

/**
 * The rule catalogue: how each detection rule is titled, what base severity it
 * carries and what investigation steps it suggests. Severity rules are
 * deterministic and documented in docs/SEVERITY_AND_CONFIDENCE.md.
 */

export function fingerprint(category: string, ruleId: string, signature: string): string {
  return createHash("sha256").update(`${category}\u0000${ruleId}\u0000${signature}`).digest("hex").slice(0, 24);
}

/** Strips volatile parts (numbers, hashes, query strings) so the same error fingerprints identically. */
export function normaliseMessage(msg: string): string {
  return msg
    .replace(/https?:\/\/[^\s"')]+/g, (u) => {
      try {
        const x = new URL(u);
        return `${x.origin}${x.pathname}`;
      } catch {
        return "<url>";
      }
    })
    .replace(/\b[0-9a-f]{8,}\b/gi, "<hex>")
    .replace(/\b\d+\b/g, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

export const SEVERITY_ORDER: Severity[] = ["info", "low", "medium", "high", "critical"];
export const raise = (s: Severity, by = 1, cap: Severity = "high"): Severity => {
  const i = Math.min(SEVERITY_ORDER.indexOf(s) + by, SEVERITY_ORDER.indexOf(cap));
  return SEVERITY_ORDER[Math.max(i, SEVERITY_ORDER.indexOf(s))]!;
};

export interface RuleDescription {
  category: Category;
  title: string;
  observed: string;
  expected: string | null;
  baseSeverity: Severity;
  baseReason: string;
  suggestions: string[];
  /** Whether a scanner navigation is enough to reproduce it. */
  reproducibleByNavigation: boolean;
}

type Meta = Record<string, any>;
const short = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export function describeRule(ruleId: string, m: Meta, message: string): RuleDescription {
  switch (ruleId) {
    case "page-status": {
      const s = Number(m.status);
      return {
        category: "availability",
        title: `Page returns HTTP ${s}`,
        observed: `Navigating to the page returned HTTP ${s}${m.finalUrl && m.finalUrl !== m.url ? ` after redirects (final: ${m.finalUrl})` : ""}.`,
        expected: "A linked page responds with a 2xx status.",
        baseSeverity: s >= 500 ? "high" : "medium",
        baseReason: s >= 500 ? "Server error status (5xx) on a page document." : "Client error status (4xx) on a page document.",
        suggestions: [
          "Check the application's route configuration for this path.",
          s >= 500 ? "Check server-side logs for the request time shown in the evidence (backend telemetry is required to see them)." : "Check whether links to this path are stale or the page was removed.",
        ],
        reproducibleByNavigation: true,
      };
    }
    case "navigation-failed":
      return {
        category: "availability",
        title: `Page could not be loaded (${short(String(m.error ?? "navigation error"), 60)})`,
        observed: `The browser could not complete navigation: ${m.error ?? "unknown error"}.`,
        expected: "A linked page loads within the request timeout.",
        baseSeverity: "high",
        baseReason: "The document did not load, so the page is unavailable to users.",
        suggestions: ["Check DNS, TLS and server availability for the host.", "Re-run the scan to see whether the failure is intermittent."],
        reproducibleByNavigation: true,
      };
    case "console-error":
      return {
        category: "console-error",
        title: `Console error: ${short(String(m.text ?? message), 100)}`,
        observed: `The browser console logged an error: ${short(String(m.text ?? message), 400)}`,
        expected: "Pages load without console errors.",
        baseSeverity: "medium",
        baseReason: "Console errors indicate failed code or requests; user impact is not established from the message alone.",
        suggestions: ["Open the page in a browser with developer tools and locate the source file and line reported with the message.", "Check whether the error appears on every route or only some (see affected routes)."],
        reproducibleByNavigation: true,
      };
    case "uncaught-exception":
      return {
        category: "frontend-runtime",
        title: `Uncaught exception: ${short(String(m.name ? `${m.name}: ${m.message}` : message), 100)}`,
        observed: `An uncaught JavaScript exception was raised: ${short(String(m.name ? `${m.name}: ${m.message}` : message), 400)}`,
        expected: "Scripts run without uncaught exceptions.",
        baseSeverity: "high",
        baseReason: "An uncaught exception can interrupt page scripts; the affected user journey is not established.",
        suggestions: ["Locate the throwing script from the recorded stack top (if collected) and reproduce locally.", "Add source maps for production bundles if the stack is minified."],
        reproducibleByNavigation: m.source === "scanner",
      };
    case "unhandled-rejection":
      return {
        category: "frontend-runtime",
        title: `Unhandled promise rejection: ${short(String(m.message ?? message), 90)}`,
        observed: `A promise was rejected with no handler: ${short(String(m.message ?? message), 400)}`,
        expected: "Promise rejections are handled.",
        baseSeverity: "medium",
        baseReason: "Unhandled rejections usually mean a failed asynchronous operation with no recovery path.",
        suggestions: ["Find the awaited call that rejects and add handling or fix its cause."],
        reproducibleByNavigation: false,
      };
    case "asset-failed": {
      const rt = String(m.resourceType ?? "resource");
      const sev: Severity = rt === "script" ? "high" : rt === "stylesheet" ? "medium" : "low";
      return {
        category: "broken-asset",
        title: `Failed ${rt} request: ${short(String(m.path ?? m.url), 80)} (${m.status ? `HTTP ${m.status}` : short(String(m.error ?? "network error"), 40)})`,
        observed: `A ${rt} request to ${m.url} ${m.status ? `returned HTTP ${m.status}` : `failed: ${m.error}`}.`,
        expected: "Referenced assets load successfully.",
        baseSeverity: sev,
        baseReason: `A failed ${rt} request. Scripts rank high (can break behaviour), stylesheets medium, images/fonts/media low.`,
        suggestions: ["Check that the asset path exists in the deployed build and that the filename hash matches.", "Check CDN or cache configuration for the asset host."],
        reproducibleByNavigation: true,
      };
    }
    case "img-broken":
      return {
        category: "broken-asset",
        title: `Image did not render: ${short(String(m.src ?? "image"), 80)}`,
        observed: `An <img> element finished loading with zero natural width (src: ${m.src ?? "empty"}).`,
        expected: "Images render.",
        baseSeverity: "low",
        baseReason: "A broken image; importance of the image to the page is not established.",
        suggestions: ["Check the image's src attribute and the file's availability and format."],
        reproducibleByNavigation: true,
      };
    case "http-error": {
      const s = Number(m.status);
      return {
        category: "network-failure",
        title: `${m.method} ${short(String(m.path ?? m.url), 70)} returned HTTP ${s}`,
        observed: `A ${m.resourceType ?? "network"} request ${m.method} ${m.url} returned HTTP ${s}.`,
        expected: "Application requests succeed.",
        baseSeverity: s >= 500 ? "high" : "medium",
        baseReason: s >= 500 ? "Server error (5xx) response to a page-initiated request." : "Client error (4xx) response to a page-initiated request.",
        suggestions: ["Check the API handler for this route and its server-side logs around the observation time (requires backend telemetry).", "Check whether the request depends on authentication or parameters the scanner did not have."],
        reproducibleByNavigation: true,
      };
    }
    case "request-failed":
      return {
        category: "network-failure",
        title: `Request failed: ${m.method} ${short(String(m.path ?? m.url), 70)} (${short(String(m.error ?? "network error"), 40)})`,
        observed: `A ${m.resourceType ?? "network"} request ${m.method} ${m.url} failed at the network level: ${m.error}.`,
        expected: "Application requests complete.",
        baseSeverity: "medium",
        baseReason: "A request failed before an HTTP response was received.",
        suggestions: ["Check CORS configuration, TLS validity and host availability for the target.", "Retry from another network to see whether the failure is environmental."],
        reproducibleByNavigation: true,
      };
    case "broken-link":
      return {
        category: "broken-link",
        title: `Broken link: ${short(String(m.target), 80)} (${m.status ? `HTTP ${m.status}` : short(String(m.error ?? "no response"), 40)})`,
        observed: `${m.target} ${m.status ? `returned HTTP ${m.status}` : `could not be fetched: ${m.error}`}. Linked from ${(m.foundOn ?? []).length} page(s).`,
        expected: "Same-origin links resolve to a 2xx page.",
        baseSeverity: Number(m.status) >= 500 ? "high" : "medium",
        baseReason: Number(m.status) >= 500 ? "A same-origin link whose target returns a server error (5xx)." : "A same-origin link that does not resolve.",
        suggestions: ["Fix or remove the link, or restore the destination.", "If the page moved, add a redirect."],
        reproducibleByNavigation: true,
      };
    case "axe": {
      const impact = String(m.impact ?? "minor");
      const sev: Severity = impact === "critical" ? "high" : impact === "serious" ? "medium" : impact === "moderate" ? "low" : "info";
      return {
        category: "accessibility",
        title: `Accessibility: ${short(String(m.help ?? m.axeRule), 100)}`,
        observed: `axe-core reported "${m.axeRule}" (${impact}) on ${m.nodes ?? "?"} element(s): ${m.description ?? ""}`,
        expected: String(m.help ?? "The element meets the accessibility rule."),
        baseSeverity: sev,
        baseReason: `axe-core impact "${impact}". Automated checks cover only part of accessibility; this is not a conformance claim.`,
        suggestions: [m.helpUrl ? `Read the rule guidance: ${m.helpUrl}` : "Read the axe-core rule guidance.", "Verify the fix with a screen reader or keyboard; automated tools find only a subset of issues."],
        reproducibleByNavigation: true,
      };
    }
    case "title-missing":
      return {
        category: "metadata",
        title: "Page has no <title>",
        observed: "The document has no non-empty <title> element.",
        expected: "Each page has a descriptive title.",
        baseSeverity: "low",
        baseReason: "Missing page title affects navigation and assistive technology.",
        suggestions: ["Set a unique, descriptive <title> for the route."],
        reproducibleByNavigation: true,
      };
    case "meta-description-missing":
      return {
        category: "metadata",
        title: "Page has no meta description",
        observed: 'No <meta name="description"> with content was found.',
        expected: "Public pages have a meta description.",
        baseSeverity: "info",
        baseReason: "Informational metadata gap.",
        suggestions: ["Add a concise meta description if the page is meant to be found through search."],
        reproducibleByNavigation: true,
      };
    case "viewport-missing":
      return {
        category: "metadata",
        title: "Page has no viewport meta tag",
        observed: 'No <meta name="viewport"> was found; mobile browsers may render the desktop layout scaled down.',
        expected: 'A viewport meta tag such as width=device-width is present.',
        baseSeverity: "low",
        baseReason: "Missing viewport tag can degrade mobile layout.",
        suggestions: ['Add <meta name="viewport" content="width=device-width, initial-scale=1">.'],
        reproducibleByNavigation: true,
      };
    case "h1-missing":
      return {
        category: "metadata",
        title: "Page has no <h1>",
        observed: "No <h1> element was found.",
        expected: "Each page has one main heading.",
        baseSeverity: "info",
        baseReason: "Informational structure gap.",
        suggestions: ["Add one <h1> that names the page."],
        reproducibleByNavigation: true,
      };
    case "horizontal-overflow": {
      const w = Number(m.viewportWidth);
      return {
        category: "responsive-layout",
        title: `Horizontal overflow at ${m.viewport} width (${w}px)`,
        observed: `At ${w}px wide the document is ${m.scrollWidth}px wide, causing horizontal scrolling.${(m.offenders ?? []).length ? ` Elements extending past the viewport include: ${(m.offenders as string[]).join(", ")}.` : ""}`,
        expected: "Content fits the viewport width without horizontal scrolling.",
        baseSeverity: w <= 480 ? "medium" : "low",
        baseReason: w <= 480 ? "Overflow at a phone-sized viewport." : "Overflow at a tablet/desktop viewport.",
        suggestions: ["Inspect the listed elements for fixed widths, long unbroken text or images without max-width.", "Test at the reported viewport width in browser device emulation."],
        reproducibleByNavigation: true,
      };
    }
    case "lcp-slow":
      return {
        category: "performance",
        title: `Slow Largest Contentful Paint (${Math.round(Number(m.value))} ms)`,
        observed: `Largest Contentful Paint measured ${Math.round(Number(m.value))} ms in headless Chromium without network or CPU throttling.`,
        expected: "LCP at or under 2500 ms (Google's \"good\" threshold).",
        baseSeverity: Number(m.value) > 4000 ? "medium" : "low",
        baseReason: "Single-run lab measurement above Core Web Vitals thresholds (2500 ms / 4000 ms).",
        suggestions: ["Identify the LCP element and check its resource size and load priority.", "Repeat the measurement; a single run varies."],
        reproducibleByNavigation: true,
      };
    case "cls-high":
      return {
        category: "performance",
        title: `Layout shift score ${Number(m.value).toFixed(3)}`,
        observed: `Cumulative Layout Shift measured ${Number(m.value).toFixed(3)} during load.`,
        expected: "CLS at or under 0.1.",
        baseSeverity: Number(m.value) > 0.25 ? "medium" : "low",
        baseReason: "Lab CLS above Core Web Vitals thresholds (0.1 / 0.25).",
        suggestions: ["Reserve space for images, embeds and late-injected content."],
        reproducibleByNavigation: true,
      };
    case "ttfb-slow":
      return {
        category: "performance",
        title: `Slow server response (TTFB ${Math.round(Number(m.value))} ms)`,
        observed: `Time to first byte measured ${Math.round(Number(m.value))} ms.`,
        expected: "TTFB at or under 800 ms.",
        baseSeverity: Number(m.value) > 1800 ? "medium" : "low",
        baseReason: "Lab TTFB above 800 ms / 1800 ms thresholds; includes network latency from the scanner's location.",
        suggestions: ["Check server-side timing and caching; compare with traces if backend telemetry is connected."],
        reproducibleByNavigation: true,
      };
    case "backend-error-span":
      return {
        category: "backend-error",
        title: `Backend error span: ${short(String(m.spanName ?? message), 90)}`,
        observed: `An OpenTelemetry span "${m.spanName}" from service "${m.service}" ended with error status${m.httpStatus ? ` (HTTP ${m.httpStatus})` : ""}${m.statusMessage ? `: ${short(String(m.statusMessage), 200)}` : ""}.`,
        expected: "Spans complete without error status.",
        baseSeverity: m.httpStatus && Number(m.httpStatus) >= 500 ? "high" : "medium",
        baseReason: "Error span reported by connected telemetry.",
        suggestions: ["Open the trace in your tracing backend using the recorded trace id.", "Check the span's exception event for the stack trace (not collected by ReproPack)."],
        reproducibleByNavigation: false,
      };
    case "backend-error-log":
      return {
        category: "backend-error",
        title: `Backend error log: ${short(String(m.body ?? message), 90)}`,
        observed: `Service "${m.service}" logged at ${m.severityText ?? "ERROR"}: ${short(String(m.body ?? message), 400)}`,
        expected: "Services run without error-level logs.",
        baseSeverity: "medium",
        baseReason: "Error-level log record from connected telemetry.",
        suggestions: ["Search your log platform for the same time window and trace id."],
        reproducibleByNavigation: false,
      };
    case "sdk-failed-request": {
      const s = Number(m.status);
      return {
        category: "network-failure",
        title: `${m.method ?? "GET"} ${short(String(m.path ?? m.url), 70)} failed in a browser session (SDK, ${s ? `HTTP ${s}` : "network error"})`,
        observed: `The frontend SDK recorded a failed request: ${m.method ?? "GET"} ${m.url} ${s ? `returned HTTP ${s}` : "failed with a network error"}.`,
        expected: "Application requests succeed.",
        baseSeverity: s >= 500 || !s ? "high" : "medium",
        baseReason: "A failed request reported from a real browser session by the SDK.",
        suggestions: ["Compare with backend telemetry for the same path and time window if connected."],
        reproducibleByNavigation: false,
      };
    }
    default:
      return {
        category: "console-error",
        title: short(message, 100),
        observed: message,
        expected: null,
        baseSeverity: "low",
        baseReason: "Unclassified rule.",
        suggestions: [],
        reproducibleByNavigation: false,
      };
  }
}
