# Security and privacy

Scope: ReproPack must only scan applications you own or are explicitly authorised to test. Creating a project requires a recorded confirmation (who, when) and the server refuses without it.

## Scanner boundaries

Non-destructive: GET navigation and passive inspection only. No form submission, login, credential use, fuzzing, brute force or load. Page-initiated POST/PUT/PATCH/DELETE requests are aborted in the network layer (tested: the fixture server receives none). Routes that look state-changing (logout, delete, checkout, payment, unsubscribe, admin...) are never visited. robots.txt is honoured. Limits (hard-capped server-side): 25 pages, depth 3, 30 s per request, 10 min per scan, one scan per project at a time. Disclosure: the scanner identifies itself in its `User-Agent`.

## SSRF
See `TECHNICAL_DECISIONS.md` D4. Blocked: non-http(s), credentials in URLs, non-allowlisted ports, internal hostnames, loopback/private/link-local/CGNAT/multicast/reserved/IPv4-mapped addresses and cloud-metadata addresses, with every resolved address checked, every redirect re-validated, and pinned sockets. 25 automated tests (`tests/security.test.ts`). `REPROPACK_ALLOW_PRIVATE_TARGETS=1` disables the private-address block and is for local testing only.

## Data handling
See `DATA_PROVENANCE.md`. Retention: 30 days per project, then deleted; project deletion removes everything immediately. Evidence files are served only through an authenticated route confined to the data directory. Reports are served with `Content-Security-Policy: default-src 'none'` and previewed in a sandboxed iframe.

## Credentials
No third-party credential is stored by this build. Ingest keys are stored as SHA-256 hashes, shown once. The administrator password lives in the environment. Never commit `.env`.

## Known issues
- `npm audit` reports 3 moderate advisories, all the same fflate issue (GHSA-px8p-9vwx-vf98) reached through Hyper Elements' `satori` peer; ReproPack passes it only its own bundled fonts. Not patchable without leaving Hyper Elements' supported peer range.
- Single administrator account; no per-user permissions or API tokens.
- In-process scan runner: a server restart during a scan marks that scan `failed` ("Interrupted") on the next boot; it is not resumed.
- Residual DNS race for third-party subresource hosts (D4). Use egress firewall rules on shared deployments.
