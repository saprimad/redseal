# RedSeal v0.3 — synthetic-data MVP

This is an initial implementation, not a production-ready service. Do not enter participant data or send actual invitations until the research protocol, security and deployment arrangements have been approved.

## Run locally

Requirements: Node.js 24 (current tested runtime) and npm.

1. Install dependencies: `npm ci`.
2. Copy `.env.example` to `.env.local`.
3. Set a researcher password (at least 12 characters), a random session secret (at least 32 characters), and the exact local origin (default `http://localhost:3000`). For example, generate the secret using `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.
4. Start: `npm run dev`.
5. Open the configured local origin and sign in. Create a fictional project and upload a synthetic PDF.

The local demo uses PGlite (embedded PostgreSQL) and private filesystem storage in the ignored `.redseal-data/` directory. It is not a configured PostgreSQL/MinIO production deployment. The repository includes alternative PostgreSQL and S3 storage adapters; these have not been integration-tested with external servers.

## Test

- `npm test`: core tests with an isolated in-memory PostgreSQL-compatible database.
- `npm run build`: Next.js production build and TypeScript checking.
- HTTP smoke test (only against a synthetic demo): set `TEST_ORIGIN` and `TEST_RESEARCHER_PASSWORD`, then run `node tests/http.mjs`.
- Browser integration test: set the same variables and `CHROMIUM_PATH` to your Chromium executable, then run `node tests/browser.mjs`. Tests create fictional records and verify the mobile BM workflow with both acknowledgement and drawn signature.

The test credentials, database and PDFs must never be used for a real study.

## Confirmed document export (v0.2)

For a completed **Confirmed** decision, use **Confirmed document** (BM: **Dokumen disahkan**) in the researcher dashboard. RedSeal checks the exact original document's stored SHA-256 before generating a derived PDF. The output contains the reviewed document pages followed by a clearly labelled RedSeal confirmation record with the recorded declaration, drawn signature if collected, MYT and UTC submission times, and technical identifiers. The original stored file remains unchanged. Corrections and declined decisions cannot produce a confirmed document. The separate PDF record and JSON record remain available.

The exported copy is not a cryptographically signed PDF; reserialising a PDF can affect existing digital signatures or specialised PDF features. The confirmation stamp documents the recorded participant response, not independent identity or scientific validation. Normal short records fit one A4 verification page; longer content may need continuation pages. Output text follows the recorded response language.

## Public participant DEMO (v0.3)

See PUBLIC_DEMO.md. New links use a 22-character random invitation token and a dedicated participant route. Public invitations are opt-in, demo-only, and served through a participant-only gateway. Existing private links retain their access restrictions.

## Current limitations and next steps

- Single researcher account per instance; no multi-user role or multi-tenant support yet.
- Invitation possession is not proof of participant identity. An independent identity check is not yet implemented.
- In-memory login attempt throttling is a demo measure, not a distributed abuse-protection mechanism. Production needs a hardened reverse proxy, threat model, access-control review, durable rate limiting, session revocation, malware policy and operational monitoring.
- PDF and signature uploads have basic validation. A drawn electronic signature is an acknowledgement record, not a certificate-backed digital signature.
- The full JSON verification record retains exact text; PDF export uses embedded standard-font character coverage and reports unsupported-character substitutions.
- Current uploads are scoped to one participant per document. Duplicate invitations are possible by design; revoke superseded invitations when issuing a replacement. Automatic invitation supersession, reminder delivery, CSV status export, retention/deletion and consent withdrawal tools are pending.
- External PostgreSQL/S3 integration, Docker Compose, backups, production HTTPS, recovery and institutional security testing are pending.
- No AI integrations. No actual participant invitations sent or real participant documents used.

## Release policy

Continue development in `dev`. Do not merge to `main` or deploy until reviewed and approved.
