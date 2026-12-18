# RedSeal

**Remote Document Verification**

Review. Confirm. Seal.

RedSeal is a self-hosted, mobile-friendly platform for remote document review and confirmation. Its current research-focused MVP supports participant validation (including transcript or interview-summary review, where appropriate) without requiring participant accounts or AI. The v0.4 development candidate also implements five configurable bilingual verification templates for research, academic, administrative, training and general review workflows. See [current status](PROJECT_STATUS.md) for the distinction between implemented features and the running DEMO.

## Software workflow

![RedSeal software workflow showing document preparation, bilingual participant review, three response choices and evidence export](docs/figures/01-redseal-workflow.svg)

*Fig. 1. Version-bound document verification workflow. v0.4 candidate extensions are marked; deployment status is recorded separately.*

## System architecture

![RedSeal self-hosted logical architecture showing private application and isolated public participant gateway](docs/figures/02-system-architecture.svg)

*Fig. 2. Self-hosted application, network boundaries, persistence and optional notification output.*

Additional figures: [Evidence and document provenance](docs/figures/03-evidence-provenance.svg) · [DEMO release lifecycle](docs/figures/04-demo-release-lifecycle.svg) · [Research member-checking use case](docs/figures/05-research-member-checking.svg). See the [complete figure catalogue](docs/figures/README.md) for captions, sources and limitations.

## MVP scope

### Researcher workspace
- Create a project and register participants using pseudonymous participant IDs.
- Upload PDF documents and create immutable document versions.
- Assign documents to participants and generate individual, expiring review links.
- Select acknowledgement, handwritten electronic signature, or both.
- Monitor invitations and review decisions; revoke or reissue invitations.
- Review correction requests and issue revised documents without overwriting prior records.
- Export a branded PDF verification record and JSON record. For confirmed decisions, export a derived document containing the reviewed PDF pages followed by the RedSeal confirmation page; the original bytes stay unchanged. The v0.4 candidate adds a project-level tracker, CSV and ZIP/audit export, scoped record management and optional researcher-only notifications.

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

## Implemented DEMO and proposed production architecture

| Component | Technology |
|---|---|
| Application | Next.js, TypeScript |
| Interface | Tailwind CSS |
| Database | Embedded PGlite in DEMO; external PostgreSQL adapter untested |
| Document storage | Private local filesystem in DEMO; S3-compatible adapter untested |
| PDF viewing and export | PDF.js, pdf-lib |
| Deployment | Docker Compose, Node.js 24, isolated optional participant gateway, MSI auto-updater |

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

## Current status — 18 December 2026 (MYT)

- **Last recorded running MSI DEMO:** v0.3 following successful rollback from the v0.4 startup failure. Live server state has not been independently rechecked.
- **Development candidate:** v0.4.0-dev.1 on `dev`, with tracker, record management, privacy snapshots, templates, notifications and project exports. Docker ownership hotfix awaits an isolated MSI runtime probe.
- **DEMO branch:** v0.4 promotion merged via [PR #5](https://github.com/saprimad/redseal/pull/5), but branch promotion is not successful deployment.
- **Production:** not approved. Synthetic documents only; no real participant data or invitations.

## Documentation

| Document | Purpose |
| --- | --- |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | Branch/release audit and next actions |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Local setup, workflows and testing |
| [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md) | Implemented candidate, migration and recorded test results |
| [MSI_DEMO.md](MSI_DEMO.md) | Deployment inspection, isolated hotfix and rollback precautions |
| [PUBLIC_DEMO.md](PUBLIC_DEMO.md) | Participant-only gateway and short links |
| [AUTO_UPDATE.md](AUTO_UPDATE.md) | Timer, health checks and failed-release handling |
| [ROADMAP.md](ROADMAP.md) | Requirements, remaining v0.5 scope and production gates |
| [AGENTS.md](AGENTS.md) | Development and research-data safeguards |
| [Visual documentation](docs/figures/README.md) | Five editable workflow, architecture, evidence and deployment diagrams |

## Product roadmap

- **v0.3:** version-bound bilingual review and opt-in public participant gateway.
- **v0.4.0-dev.1:** implemented synthetic candidate; successful MSI rollout and SMTP testing pending.
- **v0.5:** five templates and CSV/ZIP exports already implemented in the candidate; bulk workflow, reminders, branding and remaining reporting still planned.
- **v0.6:** security, identity and data governance, independent testing and production readiness.

RedSeal does not claim PDPA certification, independent identity verification, DocuSign integration or statutory digital-signature certification. A recorded confirmation is evidence of the submitted decision, not independent certification of the person, document's scientific validity or legal effect.
