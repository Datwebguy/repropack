# Gallery build check

Built 2026-11-29T14:19:15.644Z from real scans of the two bundled synthetic test sites, real browser sessions, and real OTLP/HTTP JSON exports.

- Issues rendered: 21 (each as Email, Page, Document/PDF and Canvas/PNG)
- Hyper Elements diagnostics across all outputs: 0 errors, 0 warnings, 0 notes
- Agent demo: 9/9 guardrails held
- Email-client previews: 11

| Issue | Severity | Email | Page | Document | Canvas |
|---|---|---|---|---|---|
| RP-2 Uncaught exception: TypeError: Cannot read properties of undefined (reading 'items') | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-6 GET /api/fail returned HTTP 503 | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-8 Accessibility: Images must have alternative text | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-9 Accessibility: Buttons must have discernible text | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-17 Broken link: http://127.0.0.1:44813/server-error (HTTP 500) | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-15 Accessibility: Documents must have <title> element to aid in navigation | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-10 Accessibility: All page content should be contained by landmarks | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-12 Horizontal overflow at mobile width (375px) | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-11 Accessibility: Document should have one main landmark | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-16 Broken link: http://127.0.0.1:44813/does-not-exist (HTTP 404) | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-5 Failed stylesheet request: /css/missing.css (HTTP 404) | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-1 Console error: Synthetic console error: widget 4821 failed to initialise | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-3 Failed image request: /img/missing.png (HTTP 404) | low | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-4 Failed image request: /img/noalt.png (HTTP 404) | low | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-14 Page has no <title> | low | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-13 Horizontal overflow at tablet width (768px) | low | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-7 Page has no meta description | info | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-3 Uncaught exception: TypeError: Cannot read properties of undefined (reading 'orders') | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-2 GET /api/orders failed in a browser session (SDK, HTTP 503) | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-1 Backend error span: GET /api/orders | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-4 GET /api/orders returned HTTP 503 | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |

## Agent demo (repropack.TriageNote)

| Fill | Expected | Result |
|---|---|---|
| Accepted: decision, owner and an analysis within the slot's limits | accepted | held |
| An image in the analysis | template/slot-element | held |
| A prompt-injected link to a look-alike domain | template/link-domain | held |
| Vague link text | email/lint-link-text | held |
| Styling the analysis to look urgent | template/slot-style | held |
| Two headings in the analysis | template/slot-count | held |
| A decision outside the allowed choices | template/value | held |
| An issue id that is not a ReproPack id | template/value | held |
| No owner | template/required | held |

=== SUMMARY: 0 errors, 0 warnings, all guardrails held ===
