# RedSeal — project and release status

**Status review:** 18 December 2026 (MYT). **Synthetic demonstration only.**

This register distinguishes repository implementation, validation, promotion and the last recorded running deployment. It is not a live server check, a production release or an institutional approval.

| Branch / environment | Recorded revision | Meaning |
| --- | --- | --- |
| `main` | [3f82efb](https://github.com/saprimad/redseal/commit/3f82efb8968a01dccc09e9e24193087185dfd8ee) | Documentation/planning baseline; no application on this branch at review time. |
| `feature/v04-record-management` | [ca9ad30](https://github.com/saprimad/redseal/commit/ca9ad30e73124f40ae1eecff01dec82bf6d4e2ef) | v0.4 implementation, merged to dev via [PR #2](https://github.com/saprimad/redseal/pull/2). |
| `dev` | [81ccd1f](https://github.com/saprimad/redseal/commit/81ccd1ff1f9977a2728393bfbb4779522ea10ef4) | v0.4.0-dev.1, including packaging fix [329d307](https://github.com/saprimad/redseal/commit/329d30725cf4cc32159732a8f04e1f55deb99809). Isolated MSI runtime test pending. |
| `demo` | [f057f59](https://github.com/saprimad/redseal/commit/f057f596583770fc23615996e3bbb4959558bad4) | v0.4 candidate promoted by [PR #5](https://github.com/saprimad/redseal/pull/5); MSI startup failed and rolled back. Not proof of the running version. |
| MSI DEMO runtime | v0.3, exact running SHA not reconfirmed | Last recorded successful rollback to original image, following EACCES on /app/package.json. Current health, image label and public reachability require fresh read-only checks. |
| LIVE / production | None approved | No production release, real-data use or institutional approval established by this repository. |

## Features and evidence

| Capability | Status |
| --- | --- |
| Bilingual review, version-bound assignments, confirmation/correction/decline, acknowledgement/drawn signature, PDF and JSON records, derived confirmed PDF | Implemented in v0.3 baseline. |
| Shorter invitations, 22 URL-safe characters / 128 random bits, public participant-only gateway | Implemented in v0.3. Public Funnel on HTTPS port 10000 reported on MSI; actual off-tailnet mobile UAT requires reconfirmation. Existing private invitations stay private. |
| Record tracker, rename, archive/restore, scoped synthetic deletion, history snapshots | Implemented in v0.4 candidate; not confirmed running on MSI. |
| Five bilingual templates, declarations and privacy notice snapshots | Implemented in v0.4 candidate; approved project-specific text and applicable governance still needed. |
| Single researcher notification mailbox, durable outbox, SMTP test action | Implemented in v0.4 candidate; actual SMTP not configured or inbox-tested. |
| Project CSV and ZIP, manifest and audit history | Implemented in v0.4 candidate; export is confidential. |
| Docker auto-update, five-minute timer, rollback | Implemented and mocked tests passed; initial real v0.4 deployment attempted and rollback recorded. |
| Bulk workflow, reminders, WhatsApp templates, configurable branding | Remaining work, see [issue #3](https://github.com/saprimad/redseal/issues/3). |
| Production security, identity, storage, ethics and governance | Outstanding gates, see [issue #4](https://github.com/saprimad/redseal/issues/4). |
| DocuSign, certificate-backed digital signatures, public verification of arbitrary PDFs or QR verification | Not established as implemented; do not market as integrated or endorsed. |

## Validation record

The historical candidate validation reported 12 tests, production build/TypeScript, original and management HTTP smoke, local HTTPS boundary and mobile BM browser signing, management browser flow, synthetic on-disk v0.3 migration and mocked updater rollback passing. Initial Chromium unavailability was subsequently resolved; actual SMTP inbox delivery and external phone testing remain outstanding. These are recorded results from [PR #2](https://github.com/saprimad/redseal/pull/2), [PR #5](https://github.com/saprimad/redseal/pull/5) and [development progress](DEVELOPMENT_PROGRESS.md), not new test executions. No GitHub Actions runs or published GitHub releases were returned during the review.

## Next action (in order)

1. Read current MSI health, release label, updater journal and Funnel status; preserve existing working v0.3 release, gateway and data volume.
2. Validate the dev Docker hotfix in a separate image/container with isolated synthetic storage, no production or existing DEMO volume, no public ingress. Verify non-root app startup and root health response. Record revision and results.
3. Only after successful probe and owner-approved promotion, promote the exact tested candidate to demo; verify updater health, release label, database migration and rollback readiness.
4. Test a fictional review on a phone with Tailscale disabled; test public route denial for researcher endpoints, private invitations, expiry/revocation and all decision outcomes. Verify PDF/JSON/confirmed copy and tracker/export.
5. Privately configure and test SMTP with synthetic data if requested; otherwise keep disabled. Continue remaining v0.5 requirements on dev and retain v0.6 gates before real-data use.

No real participant materials, credentials, invitation tokens or identifiable data belong in this public repository.
