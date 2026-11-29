# Technical decisions

Each decision lists alternatives considered and the evidence or reasoning. Items marked *not tested* were judged on documentation or reasoning only.

**D1. Modular TypeScript monolith (Hono API + Vite/React client), no microservices.** The handoff asks for a modular monolith. Scan execution runs in-process (one scan per project at a time, `AbortController` for stop). Alternatives: a queue/worker process (BullMQ/Redis) is more robust for multi-tenant load but adds infrastructure; *not tested*. A scan interrupted by a server restart is marked `failed` on the next boot and is not resumed.

**D2. SQLite through Node's built-in `node:sqlite`.** Zero native dependencies, one file to back up, adequate for a single-administrator tool. Cost: Node prints an experimental warning (Node 22.23.5 in use). Alternative `better-sqlite3` is mature but needs a native build; *not tested here*. Schema is plain SQL, so moving to PostgreSQL later is mechanical.

**D3. Playwright for the browser, axe-core for accessibility, native Performance APIs for timings.** Playwright gives console/network events and request interception (needed for SSRF enforcement). axe-core is the standard rules engine. Lighthouse was reserved (heavy, separate Chrome session). Pinned `playwright-core@1.63.0` to match the preinstalled Chromium 1243.

**D4. SSRF defence in three layers** (`src/server/security/ssrf.ts`, `scanner/http.ts`, `scanner/scan.ts`). (1) Every URL is validated: http/https only, no embedded credentials, port allowlist (80/443/8080/8443), internal hostnames refused, **every resolved address** checked against loopback/private/link-local/CGNAT/multicast/reserved/mapped ranges (covers cloud metadata 169.254.169.254). (2) Link checks and robots.txt use a custom client that validates each redirect hop and pins the socket to the validated address (defeats DNS rebinding). (3) The browser pins the approved host to its validated IP with `--host-resolver-rules`, and a Playwright route handler validates the host of every other request and aborts state-changing methods. Residual risk: third-party subresource hosts are validated at request time, not pinned, so a hostile DNS server could still race that one lookup; the effect is limited to a GET from the scanner host to an address the host could reach. Egress firewall rules are recommended for any shared deployment.

**D5. Deterministic grouping, not similarity.** Events group only on an exact fingerprint of `(category, rule, normalised signature)`. Volatile numbers, hashes and query strings are normalised so the same error repeats group; "similar-looking" text never merges. Users can merge/split manually, and merges leave an alias so later events join. Alternatives (embedding similarity, Levenshtein) were rejected because they cannot be explained to an engineer.

**D6. Correlation is labelled, never causal.** Links come only from a shared trace id, or the same URL path within 120 s across different sources.

**D7. Telemetry: own small SDK + OTLP/HTTP JSON.** A tiny SDK avoids vendoring Sentry's. OTLP gives vendor-neutral backend intake. Only error spans/logs and allowlisted fields are stored. Protobuf is refused with 415 rather than silently mis-parsed. Alternatives: Sentry-compatible ingest (reserved), full OpenTelemetry Collector (out of scope).

**D8. Hyper Elements: four separate roots fed by one view model.** `ReportViewModel` (`src/server/reports/viewModel.ts`) is built from stored rows; `toValues.ts` maps it into each template's typed fields. Page and Document take report sections as `prop.blocks()` (nine approved types), the Email takes a small typed subset, the Canvas a deliberately smaller one. Details and every constraint found are in `HYPER_ELEMENTS.md`.

**D9. Document pagination is done by the template.** Hyper Elements' Documents do not flow content across pages ("content taller than its page is cut off"). The Document template converts sections into "atoms" with estimated heights and packs them onto explicit `Document.Page`s, never ending a page on a heading. The estimate is verified by the `document/overflow` rule, a stress test with 30 evidence items and a test that generates a report for every issue of a real scan.

**D10. Report link policy.** Templates require `links.domains` to contain only the ReproPack host. Evidence URLs from scanned sites are shown as plain text, never as links, so scanned content cannot inject a clickable link into a report. Hyper Elements rejects bare `localhost` in `links.domains`, so the default `REPROPACK_PUBLIC_URL` is `http://repropack.localhost:5173` (`*.localhost` resolves to loopback in current browsers).

**D11. Authentication.** A single administrator password (`REPROPACK_ADMIN_PASSWORD`, constant-time compare, login rate limit), HMAC-signed `HttpOnly; SameSite=Strict` session cookie, `Origin` check on state-changing requests. Ingest endpoints use per-project keys whose hash (not the key) is stored; the key is shown once and can be rotated. Multi-user accounts and API tokens are out of scope for this release.

**D12. Fixtures are real servers, labelled.** The test site is an actual HTTP server so the scanner's observations are genuine; the target is synthetic and projects pointing at it are flagged `test-fixture`.
