# Severity and confidence rules

Severity and confidence are separate. Severity says how bad the observed behaviour looks; confidence says how well the evidence supports the finding. A critical-looking event with weak evidence shows both. Rules are deterministic and live in `src/server/issues/rules.ts` and `engine.ts`; every issue stores the factors that applied.

## Severity

Base severity comes from the rule:

| Rule | Base |
|---|---|
| Entry route `/` unavailable (5xx or navigation failure) | critical |
| Page 5xx, navigation failure, uncaught exception, backend error span with HTTP >= 500, SDK failed request with 5xx/network error, failed `<script>` request, broken link whose target returns 5xx, axe impact *critical* | high |
| Page/link/request 4xx, console error, unhandled rejection, failed stylesheet, request failed at network level, backend error log/span (no 5xx), axe *serious*, mobile horizontal overflow (<= 480 px), LCP > 4000 ms, CLS > 0.25, TTFB > 1800 ms | medium |
| Failed image/font/media, broken `<img>`, missing `<title>`/viewport meta, axe *moderate*, tablet/desktop overflow, LCP > 2500 ms, CLS > 0.1, TTFB > 800 ms | low |
| Missing meta description or `<h1>`, axe *minor* | info |

Modifiers (each recorded as a factor):

- **scope**: raised one level (cap *high*) when the issue spans >= 3 routes.
- **frequency**: raised one level (cap *high*) when >= 5 distinct anonymous SDK sessions report it.

Severity never reaches *critical* except by the entry-route availability rule.

## Confidence

Starts *high* when every event was directly measured or reported by instrumentation. Reduced to *medium* for heuristic detections, for a single telemetry event with no repeat, and for single-run performance measurements. Reduced to *low* when no evidence artefact is attached. Accessibility results carry a note that automated checks do not prove accessibility.

## What is never inferred

Root causes, affected-user counts, user journeys and expected behaviour beyond a rule's stated standard (for example "LCP at or under 2500 ms"). Suggestions are always prefixed "Suggestion (not a confirmed cause)".
