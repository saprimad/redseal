# Development increment — record management and research workflow

**Reviewed 18 December 2026 (MYT).** See [PROJECT_STATUS.md](PROJECT_STATUS.md) for the audited branch and deployment state.

This increment is a development preview for synthetic DEMO only. Initial promotion of f057f59 was attempted on MSI and rolled back after a container startup permission failure; a dev-only packaging hotfix is awaiting an isolated runtime probe. This is not a production release.

## Implemented in this increment

- Bilingual verification tracker, latest assignment/version/invitation semantics, search/project/status filters and archived view.
- Scoped project/document rename, archive/restore with outstanding invitations revoked, empty-project deletion; historic labels frozen on invitations. Existing legacy invitations are backfilled from their current labels during additive migration.
- Explicit DEMO-only archived synthetic document deletion, related database record cleanup and durable object-deletion retry queue. Do not reset volumes. Real-data erasure procedures remain an institutional/production requirement.
- Single privately configured SMTP recipient, opt-in DEMO notifications for committed decisions, durable outbox, bounded retry for explicit transient refusals, ambiguous outcome marked for manual review, SMTP test action and status counts. The local server drains the queue after initialization. A notification failure must not change the saved review.
- Configurable bilingual privacy notice acknowledgement separate from decision, with notice snapshot/version preserved on the invitation and in PDF/JSON records. This does not establish a lawful basis or meet every legal notice requirement by itself.
- Five project verification template presets, editable bilingual declaration statements, and immutable declaration snapshots checked on confirmation and included in evidence exports. Research is the backwards-compatible default. Recipient-role labels are based on the selected template.
- Project CSV and ZIP with scoped original/version documents, confirmed documents only where actually confirmed, verification PDFs, JSON records and audit history. Manual confirmation for ZIP; 250-version/500-review and 64 MiB uncompressed export limits to constrain resource use. UUID path names avoid unsafe identifiers; status CSV maps them to display titles and protects common spreadsheet formulas.

## SMTP configuration

Use private server environment values documented in .env.example. Do not commit any actual recipient or SMTP credentials. SMTP is intentionally disabled unless all needed values are configured, and is limited to synthetic DEMO. Require TLS on port 587 or implicit TLS on port 465. After deployment approval, configure the chosen sender service and one researcher recipient; use the Test email action and check the inbox. SMTP acceptance is not proof of delivery. Ambiguous outcomes are not replayed automatically because the message may have been accepted.

## Migration and testing

Take an approved, restorable backup before any future deployment; migration adds nullable snapshot fields, archive timestamps, deletion queue, notification outbox and privacy/template metadata. Test with a synthetic copy of the previous volume before promoting. No production dataset was accessed.

Run:
- `npm ci`
- `npm test`
- `npm run build`
- `node tests/http.mjs` and `node tests/management-http.mjs` against a synthetic local instance with `TEST_ORIGIN` and `TEST_RESEARCHER_PASSWORD`.
- `node tests/browser.mjs` on a system with an installed compatible Chromium binary; use `CHROMIUM_PATH` when needed.
- Re-run public gateway and mobile external access checks before approval.

## Validation performed on this candidate

- 12 automated unit/integration tests passed, including existing version-bound review and gateway allowlist tests.
- Next.js production build and TypeScript passed.
- Original HTTP smoke test and new management HTTP test passed against separately created synthetic local databases.
- Subsequently, a compatible Chromium test binary was obtained: local public HTTPS/mobile BM signing and management browser flows passed. Synthetic on-disk v0.3 → v0.4 migration and legacy record access after rollback passed. Actual SMTP inbox delivery and external MSI phone verification remain pending.
- A fresh nested DEMO data directory initially failed to initialise, so directory creation was fixed and HTTP tests rerun successfully.
- No real participant data, actual SMTP recipient or credentials were used in the local candidate tests. MSI deployment was subsequently attempted and rolled back as recorded below.

## MSI packaging hotfix (17 December 2026)

The approved demo build succeeded, but startup returned `EACCES` on `/app/package.json` as non-root `node`. The updater intentionally sets `umask 077` for worktrees, and the previous Dockerfile copied files with their restrictive permissions while leaving them owned by root. The hotfix assigns copied source and manifests to `node`, creates `/app` with the correct ownership, and runs dependency install, build, runtime-read checks and start as that non-root user. The old v0.3 image was restored successfully. Validate the new image in a separate network-isolated container without the existing demo volume before promoting. Never remove the existing public gateway or reset permissions/volumes. The dev hotfix [329d307](https://github.com/saprimad/redseal/commit/329d30725cf4cc32159732a8f04e1f55deb99809) changes packaging only; Docker runtime verification on MSI is pending. The DEMO branch remains f057f59 and must not be equated with the running image. See [MSI_DEMO.md](MSI_DEMO.md) for the release probe and [AUTO_UPDATE.md](AUTO_UPDATE.md) for read-only inspection.

## Outstanding release gates

See ROADMAP.md for fuller requirements. Bulk PDF upload/preview, reusable duplication, authorised WhatsApp workflow and reminders, optional daily summaries, organisation branding, formal retention/withdrawal/erasure policies, configured incident response, backup/restore drills, production access/identity controls, external PostgreSQL/S3 integration, independent security review and institutional/ethics approval remain outstanding. Privacy text must be reviewed and supplied per project. No claim of legal certification or production readiness is authorised.

Do not promote the packaging hotfix until the isolated MSI image starts successfully and responds to a root health request. SMTP must remain disabled unless privately configured and tested with synthetic data. Confirm the actual MSI deployment and external phone flow after promotion.
