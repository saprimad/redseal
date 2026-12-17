# RedSeal

**Remote Document Verification**

Review. Confirm. Seal.

RedSeal is a self-hosted, mobile-friendly platform for remote document review and confirmation. Its current research-focused MVP supports participant validation (including transcript or interview-summary review, where appropriate) without requiring participant accounts or AI. General-purpose verification templates for academic, administrative, training and other document-review workflows are planned; see the [product roadmap](ROADMAP.md).

## MVP scope

### Researcher workspace
- Create a project and register participants using pseudonymous participant IDs.
- Upload PDF documents and create immutable document versions.
- Assign documents to participants and generate individual, expiring review links.
- Select acknowledgement, handwritten electronic signature, or both.
- Monitor invitations and review decisions; revoke or reissue invitations.
- Review correction requests and issue revised documents without overwriting prior records.
- Export a branded PDF verification record and JSON record. For confirmed decisions, export a derived document containing the reviewed PDF pages followed by the RedSeal confirmation page; the original bytes stay unchanged. A project-level status report remains planned.

### Participant portal
- Open the individual review invitation on a phone, tablet or computer.
- Review the exact assigned document in a responsive PDF viewer.
- Choose English or Bahasa Melayu.
- Confirm the document, request corrections, or decline to confirm.
- Provide optional comments (required when requesting corrections).
- If required, acknowledge the confirmation statement and/or draw a signature on screen.
- Receive a receipt after successfully submitting the decision.

A participant must never be required to agree in order to complete the workflow.

## Workflow

1. Researcher uploads and assigns a specific document version.
2. RedSeal generates a revocable, expiring invitation tied to that assignment.
3. Participant accesses and reviews the document.
4. Participant submits a decision and the configured confirmation method.
5. RedSeal records the decision against the exact document version.
6. If corrections are requested, the researcher can upload a new version and invite the participant to review again.
7. Researcher exports the verification record.

## Verification record

Record the project ID, participant ID, document ID and version, SHA-256 hash of the document bytes, decision, confirmation statement version, confirmation method, comments (if supplied), server-recorded UTC submission time and an audit event ID. Include the signature image only when explicitly required and collected. Present local time with its time zone when displaying or exporting timestamps.

A verification record documents a participant's submitted decision. It does not, by itself, certify the scientific accuracy of the research or establish the legal equivalence of a handwritten electronic signature to a qualified digital signature.

## Proposed architecture

| Component | Technology |
|---|---|
| Application | Next.js, TypeScript |
| Interface | Tailwind CSS |
| Database | PostgreSQL |
| Document storage | Private S3-compatible storage (e.g. MinIO) |
| PDF viewing | PDF.js |
| Deployment | Docker Compose, self-hosted |

No AI, transcription, automated qualitative coding or LLM integrations are in scope.

## Privacy and security requirements

- Keep research documents, participant identities, signatures, credentials and production database dumps outside Git.
- Use authenticated researcher access and enforce project and participant authorisation server-side.
- Use high-entropy invitation tokens, store only their hashes, support expiry and revocation, and bind invitations to one document assignment/version. Treat possession of an invitation as access, not proof of a person's identity. An additional identity check may be configured according to the approved research protocol.
- Require HTTPS for remote deployment, secure cookie settings, CSRF protection, rate limiting and validated uploads. Do not expose public object-storage URLs; authorise document retrieval.
- Do not log raw invitation tokens, signatures, document contents or other sensitive identifiers.
- Protect private database and object-storage access; define backup, retention, deletion and consent-withdrawal procedures before live use.
- Record review and correction events without silently overwriting the earlier decisions. Provide idempotent submissions.
- Collect the minimum personal data required by the approved study protocol.
- Use synthetic documents and participants for demos, tests and public repository examples.
- Production use with real participants requires appropriate institutional approval, security testing and an agreed data-handling process.

## Product roadmap

The development candidate includes a first implementation of record management, notifications, notice/declaration snapshots, and project exports. See [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md) for the implemented scope, tests and remaining release gates.

See [ROADMAP.md](ROADMAP.md) for the recorded requirements, release gates and Malaysian legal/privacy considerations:

- **v0.4 (planned):** Record management, participant/recipient tracker, researcher email notifications and privacy foundations.
- **v0.5 (planned):** General verification templates, bulk workflow, reminders and project export.
- **v0.6 (planned):** Security assessment, identity and data controls, and production readiness.

These are planned features, not current release capabilities. RedSeal does not claim PDPA certification, independent identity verification or statutory digital-signature certification. Continue to use synthetic documents in DEMO until an appropriate production deployment and institutional/data-handling approvals are in place.

## Development milestones

1. Project setup, data model and researcher authentication.
2. Document upload, document hashing, versioning and individual invitation generation.
3. Bilingual mobile participant portal and confirmation methods.
4. Correction workflow, dashboard, verification records and PDF export.
5. End-to-end tests, access-control tests and synthetic-data demo.
6. Deployment and researcher acceptance testing before any real research data is used.

## Status

Version 0.3: synthetic-data MVP implemented on the `dev` branch. Core tests, Next.js build, HTTP integration and mobile browser review flow passed locally. See [DEVELOPMENT.md](DEVELOPMENT.md) for setup, test commands and limitations. See [PUBLIC_DEMO.md](PUBLIC_DEMO.md) for the opt-in public participant-only DEMO gateway and shorter invitation links. Production deployment, external PostgreSQL and S3 integration testing, operational hardening and institutional approval remain pending. Do not upload real participant data yet.

