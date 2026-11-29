# Gallery build check

Built 2026-11-29T18:58:53.911Z from real scans of the two bundled synthetic test sites, real browser sessions, and real OTLP/HTTP JSON exports.

- Issues rendered: 21 (each as Email, Page, Document/PDF and Canvas/PNG)
- Hyper Elements diagnostics across all outputs: 0 errors, 0 warnings, 0 notes
- Note guardrails: 13 of 13 fills behaved as expected
- Independent verification (pdftotext, text and PNG reads): 315/315 checks passed
- Email QA: 22 client previews (light and dark), 0 flagged; email 15,261 bytes, Gmail clipping budget met ([REPORT](email-clients/REPORT.md))
- Handoff loop: triage note created; a resolution citing the original scan was refused ("Scan scn_7f228cd5837242c1 started before RP-1 was last seen (2026-11-29T18:58:05.062Z); it cannot verify a fix. Run a new scan."); after the fix and a real re-scan (scn_d591a0c434f84409) the resolution was accepted
- Hero and social images: 0 diagnostics

| Issue | Severity | Email | Page | Document | Canvas |
|---|---|---|---|---|---|
| RP-1 Uncaught exception: TypeError: Cannot read properties of undefined (reading 'items') | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-3 GET /api/fail returned HTTP 503 | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-10 Accessibility: Images must have alternative text | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-8 Accessibility: Buttons must have discernible text | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-16 Broken link: http://127.0.0.1:42807/server-error (HTTP 500) | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-15 Accessibility: Documents must have <title> element to aid in navigation | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-9 Accessibility: All page content should be contained by landmarks | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-12 Horizontal overflow at mobile width (375px) | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-11 Accessibility: Document should have one main landmark | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-17 Broken link: http://127.0.0.1:42807/does-not-exist (HTTP 404) | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-6 Failed stylesheet request: /css/missing.css (HTTP 404) | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-2 Console error: Synthetic console error: widget 4821 failed to initialise | medium | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-4 Failed image request: /img/missing.png (HTTP 404) | low | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-5 Failed image request: /img/noalt.png (HTTP 404) | low | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-14 Page has no <title> | low | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-13 Horizontal overflow at tablet width (768px) | low | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-7 Page has no meta description | info | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-3 Uncaught exception: TypeError: Cannot read properties of undefined (reading 'orders') | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-2 GET /api/orders failed in a browser session (SDK, HTTP 503) | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-1 Backend error span: GET /api/orders | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |
| RP-4 GET /api/orders returned HTTP 503 | high | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n | 0e 0w 0n |

## Note guardrails (repropack.TriageNote, repropack.ResolutionNote)

| Fill | Expected | Result |
|---|---|---|
| Accepted: decision, owner and an analysis within the slot's limits | accepted | as expected |
| An image in the analysis | template/slot-element | as expected |
| A prompt-injected link to a look-alike domain | template/link-domain | as expected |
| Vague link text | email/lint-link-text | as expected |
| Styling the analysis to look urgent | template/slot-style | as expected |
| Two headings in the analysis | template/slot-count | as expected |
| A decision outside the allowed choices | template/value | as expected |
| An issue id that is not a ReproPack id | template/value | as expected |
| No owner | template/required | as expected |
| Resolution accepted: outcome and the verifying scan id | accepted | as expected |
| Resolution claiming an outcome the template does not offer | template/value | as expected |
| Resolution citing a scan in free text | template/value | as expected |
| Resolution with no verifying scan | template/required | as expected |

ReproPack build check passed: 84 outputs, 0 errors, 0 warnings, 0 notes; guardrails 13/13.
