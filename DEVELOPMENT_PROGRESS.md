# Development increment — record management and research workflow

This increment is a development candidate, not a promoted DEMO or production release. It remains synthetic-only.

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
- Browser test was attempted but the system Chromium executable was missing; this is not a browser pass. Actual SMTP inbox delivery, external gateway/phone access and previous-volume migration are pending.
- A fresh nested DEMO data directory initially failed to initialise, so directory creation was fixed and HTTP tests rerun successfully.
- No real participant data, actual SMTP recipient, credentials or deployment changes were used.

## Outstanding release gates

See ROADMAP.md for fuller requirements. Bulk PDF upload/preview, reusable duplication, authorised WhatsApp workflow and reminders, optional daily summaries, organisation branding, formal retention/withdrawal/erasure policies, configured incident response, backup/restore drills, production access/identity controls, external PostgreSQL/S3 integration, independent security review and institutional/ethics approval remain outstanding. Privacy text must be reviewed and supplied per project. No claim of legal certification or production readiness is authorised.

Do not promote this candidate until integration and browser testing, persistence migration and actual SMTP inbox testing (synthetic only) are satisfactory.
