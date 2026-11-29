# Official Resources and Challenge Requirements

This file contains the URLs supplied for the challenge and additional
implementation references.

## Hyper Elements: official project links

-   GitHub repository: https://github.com/hyper-elements/hyper-elements
-   Main documentation: https://www.hyperelements.dev/docs
-   Landing page: https://www.hyperelements.dev/
-   Templates: https://www.hyperelements.dev/docs/templates
-   Fields, values and formats:
    https://www.hyperelements.dev/docs/templates/fields
-   Slots and blocks: https://www.hyperelements.dev/docs/templates/slots
-   Rules, checks and diagnostics:
    https://www.hyperelements.dev/docs/templates/rules
-   AI agent guide: https://www.hyperelements.dev/docs/guides/ai-agents
-   CLI documentation: https://www.hyperelements.dev/docs/cli
-   CLI reference: https://www.hyperelements.dev/docs/cli/reference
-   Quickstart: https://www.hyperelements.dev/docs/quickstart
-   AI agent landing page: https://www.hyperelements.dev/ai
-   Template gallery: https://www.hyperelements.dev/templates
-   Discussions:
    https://github.com/hyper-elements/hyper-elements/discussions
-   Challenge submission category:
    https://github.com/hyper-elements/hyper-elements/discussions/new?category=challenge-submissions
-   Official skill: https://skills.sh/hyper-elements/hyper-elements
-   Full LLM documentation: https://www.hyperelements.dev/llms-full.txt
-   Short LLM documentation: https://www.hyperelements.dev/llms.txt

## Repository files inspected for this handoff

The following current repository files were fetched and reviewed: -
`README.md` - `AGENTS.md` - `CONTRIBUTING.md` - `.nvmrc` -
`package.json` - `packages/internal/core/README.md` -
`packages/react/package.json` - `skills/hyper-elements/SKILL.md` -
`skills/email-testing/SKILL.md` - `skills/brand-templates/SKILL.md` was
requested; verify the full file in the live repository if its contents
were not returned by the fetch. - Root directory listing.

Repository-specific facts observed during review: - The repository is a
pnpm monorepo. - Root package manager declaration is pnpm 9.7.0. -
`.nvmrc` currently specifies Node v22.18.0. - `CONTRIBUTING.md` says
Node 20+ and pnpm 9.7+. - `@hyper-elements/react` package metadata
currently reports version 0.5.0. - The React package exposes separate
`/template`, `/pdf`, `/image`, `/builder` and `/inspect` entry points. -
PDF and image renderers use optional peer dependencies. - The official
README describes three skills: `hyper-elements`, `email-testing`, and
`brand-templates`. - Verify all of these against the live repository and
installed package before implementation. The repo can change.

## Challenge announcement and FAQ

-   Original X announcement:
    https://x.com/unlayer/status/2122323522810720485
-   Challenge FAQ:
    https://unlayer.notion.site/Hyper-Elements-Template-Challenge-FAQ-4170ceb4c8e180ddb512d69e3792585d
-   Official submission category:
    https://github.com/hyper-elements/hyper-elements/discussions/new?category=challenge-submissions

The announcement says: - Five winners receive \$100 each from a \$500
prize pool. - Deadline: November 29, 2026 at 23:59 UTC. - Winning
templates are featured in the official gallery. - Hyper Elements must be
meaningfully used. - Source must be in a public GitHub repository. - The
repository must include complete source code. - README must explain
Hyper Elements usage. - README must include screenshot, GIF or video. -
README must include run/reproduction instructions. - Submit through
GitHub Discussions using the challenge submission category. - Star the
Hyper Elements repository. - Live deployment is not required. - There is
no cap on submissions per builder. - Judging is holistic: originality,
design quality, practical value, effective use of Hyper Elements and
overall execution.

The challenge FAQ page was not fully accessible during research. Re-open
it directly and verify any additional rules, eligibility conditions,
submission format, and deadline details. Do not claim the FAQ has been
fully checked until its contents have been read.

## Additional implementation references

### Browser automation

-   Playwright documentation: https://playwright.dev/docs/intro
-   Playwright API: https://playwright.dev/docs/api/class-browser

Use Playwright for controlled browser navigation, page inspection,
console capture, network event capture, and screenshots. Review its
current API and safe browser configuration before coding.

### Accessibility

-   axe-core repository: https://github.com/dequelabs/axe-core
-   axe-core documentation:
    https://github.com/dequelabs/axe-core/blob/develop/doc/API.md

Use automated accessibility checks as one source of findings. Do not
claim automated checks prove full accessibility.

### Performance

-   Lighthouse overview:
    https://developer.chrome.com/docs/lighthouse/overview
-   Lighthouse CI: https://github.com/GoogleChrome/lighthouse-ci

Use Lighthouse selectively for performance and quality audits. Record
the measurement conditions. Avoid treating a score as a complete
diagnosis.

### Backend telemetry

-   OpenTelemetry overview:
    https://opentelemetry.io/docs/what-is-opentelemetry/
-   OpenTelemetry JavaScript:
    https://opentelemetry.io/docs/languages/js/
-   OpenTelemetry concepts:
    https://opentelemetry.io/docs/concepts/signals/

Use OpenTelemetry as an interoperability path for traces, metrics and
logs. It does not automatically expose a backend. The application owner
must instrument or connect the services.

## Prior winner and entrant research context

Use these examples as inspiration. Do not reject an idea because a
similar product exists.

-   Shipped: release information transformed into multiple outputs.
-   REWIND: one dataset adapted to web, email and PDF, with
    format-specific storytelling.
-   QuotaPulse: billing telemetry transformed into consistent outputs
    with cross-output checks.
-   AeroPass: one flight record transformed into passenger-facing
    materials with validation.

Current entrant examples supplied during research: - QuotaPulse:
https://github.com/bigmantech001/QuotaPulse - AeroPass:
https://github.com/mrnetwork0001/AeroPass

Earlier winner examples supplied by the user include: - Postmark
Challenge projects: https://dev.to/t/postmarkchallenge - Resend and
Convex hackathon: https://resend.com/blog - Unlayer Build with Elements
Challenge examples: check the challenge's original public results and
project links before citing exact winner details.

These examples show useful patterns: one canonical source, multiple
useful outputs, consistent facts, and validation. They are not
restrictions on product category.

## Competitor research principle

Products such as Jam, Marker.io, Usersnap, Userback, and monitoring
platforms are references for feature comparison and user research. Their
existence does not disqualify ReproPack. Study their workflows,
strengths, limitations, pricing and user feedback. Do not copy their
branding or assume a gap without evidence.
