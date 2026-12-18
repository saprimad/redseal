# RedSeal product roadmap and requirements register

**Product direction:** Remote Document Verification — Review. Confirm. Seal.

**Recorded:** 17 December 2026 (MYT) — status reviewed 18 December 2026 (MYT)  
**Status:** Planned requirements unless explicitly marked implemented or tested. This document is not a release authorisation, legal opinion, compliance certification or approval for live research data.

## 1. Baseline and product positioning

RedSeal v0.3 is a self-hosted, bilingual synthetic-data MVP for remote document review and confirmation. Its research-specific workflow must remain supported as a first-class template, while later releases generalise the product for research, academic, administrative, training and general document verification use. Do not add AI, automatic interpretation, transcription or qualitative coding.

The v0.3 public participant-only DEMO has been promoted to `demo` (merge commit `76806d6`). The MSI deployment built successfully and passed its local gateway admin isolation check. On 17 December 2026 the server reported the public Funnel on HTTPS port 10000; ports 443 and 8443 were retained for existing services. A synthetic review verification PDF containing a confirmation declaration, drawn signature, timestamp, document version, audit ID and original document SHA-256 was inspected. The complete external/mobile flow with Tailscale disabled, public endpoint allowlist, confirmed-copy and JSON export checks have not all been independently verified. Public DEMO remains synthetic-only.

**Workflow:** assign exact PDF version → create expiring individual invitation → recipient reviews and confirms, requests corrections or declines → record outcome and optional signature → export an evidence record and, for confirmed reviews, a combined document. Corrections must create new versions rather than silently overwrite existing evidence. Recipients must not be forced to agree.

## Implementation status overlay (18 December 2026)

The requirements below are retained for acceptance and traceability; do not interpret them all as outstanding work. [PROJECT_STATUS.md](PROJECT_STATUS.md) is the dated release register. [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md) records candidate details.

| Requirement group | Current evidence / remainder |
| --- | --- |
| v0.4 tracker and record management | Candidate implemented. Tracker counts document rows and distinct recipients separately; archive revokes outstanding links; scoped synthetic cleanup implemented. Real-data erasure remains pending. |
| v0.4 notifications | Single private researcher SMTP configuration, test action and durable outbox implemented. Real inbox test, per-event preferences and summaries outstanding. |
| v0.4 privacy | Bilingual versioned notice and declaration snapshots implemented. Approved notice/terms, retention, access, withdrawal and incident procedures still required. |
| v0.4 acceptance | Local 12-test/build/HTTP/browser/migration checks reported passed. MSI startup failed after promotion of f057f59; v0.3 restored. Dev Docker ownership fix awaits isolated probe and successful approved promotion. |
| v0.5 templates and exports | Five presets with bilingual declaration snapshots, CSV, ZIP and project audit export implemented early in v0.4 candidate. Bulk upload, duplication, reminders, WhatsApp templates, organisation branding and improved audit/accessibility outstanding ([issue #3](https://github.com/saprimad/redseal/issues/3)). |
| v0.6 | Production readiness remains unapproved ([issue #4](https://github.com/saprimad/redseal/issues/4)). |

## 2. v0.4 — Record Management, Notifications & Privacy Foundations

### Record management and tracker (high priority)

- Edit project and document display metadata without rewriting historic verification evidence; maintain immutable IDs, document bytes, version identifiers and hashes captured at response time.
- Search and filter by project, recipient/participant ID, document, version and decision/status.
- Add a project-level tracker showing total assigned recipients and counts of confirmed, correction requested, declined, awaiting response, expired, revoked and not invited. Display last invitation, response date, version and relevant actions. Define denominators clearly; distinguish completed decisions from confirmed decisions.
- Archive and restore projects/documents without destroying their audit history; archived records must not silently remain available through active invitations. Explicitly define invitation handling.
- Delete empty projects and explicitly identified synthetic/test documents and their associated dependent demo records from storage/database using safe, scoped operations. Revoke affected invitations, require confirmation, show an impact preview, test referential integrity and protect real records by default. Never delete the Docker volume to remove a single record.
- Real-data erasure is **not** the same as test cleanup: establish the applicable data retention, withdrawal, access, erasure and legal/ethics requirements before implementing authorised deletion. Preserve appropriate, minimal and non-identifying evidence only where justified; do not promise indefinite retention or indiscriminate audit deletion.
- Keep existing version/review exports and bilingual correction/reissue workflow working; add regression tests for existing v0.3 data and migration.

### Automated email notifications (high priority)

- Researcher/administrator can configure one notification recipient via private server configuration; do not hardcode the actual address or SMTP credentials in source, examples, logs, repository or client bundles.
- Owner requests a single researcher mailbox only, no participant emails or external recipients by default. Provide private SMTP configuration and a Test Email action; credentials must never be returned to the browser. Document setup using placeholders (e.g. `REDSEAL_NOTIFICATION_TO`, `REDSEAL_SMTP_HOST`).
- After a successful, committed review, send a notification for confirmed, corrections requested and declined decisions. Include minimally necessary pseudonymous project/recipient reference, decision, document version, timestamp and a configured **private** researcher dashboard link. Exclude document contents, comments, signature image, invitation tokens and sensitive PDF attachments by default.
- Keep review submission independent of the email provider's availability; use a durable outbox, bounded retries, deduplication/idempotency and useful delivery state. A failed email must not undo a completed review or result in duplicate review records.
- Provide opt-in per-event notification settings and, optionally, a daily summary later. Test SMTP success, failure, retry, duplicate prevention and isolation; do not claim delivery until the mail service reports acceptance.
- Use synthetic-only content in DEMO notifications and test the designated inbox before any approved live use.

### Privacy by design foundations (high priority)

- Provide accessible, versioned Privacy Notice and Terms of Use in Bahasa Melayu and English. For each project record the applicable data controller, contact, purposes, data categories, recipients/disclosures, choices, access/correction and retention information. State whether information is voluntary/required and consequences where relevant. Use approved text, not invented institutional endorsement.
- Distinguish a privacy notice acknowledgement from the lawful basis/consent for processing, research informed consent, and agreement with a particular document. Do not bundle these or prevent a recipient from requesting corrections or declining confirmation. Store the applicable notice and declaration version with each review.
- Minimise data (prefer pseudonymous IDs); keep original documents and signatures private, do not expose public storage URLs; retain expiry/revoke, TLS, origin validation, server-side authorisation and rate limiting. Avoid email attachments, sensitive logs and third-party URL shorteners for bearer invitations.
- Provide configuration and procedures for retention, access/correction requests and permitted withdrawal/erasure. An archive is not necessarily deletion. Define incident response and the handling of breach notifications where legally applicable.
- Add reviewable audit history, including record management events, and document why each data category is necessary. Hashes support document integrity checks but do not, alone, verify a person's identity or guarantee authenticity of all evidence.

### v0.4 acceptance

- Use synthetic participants and documents only.
- Scoped changes do not corrupt previous versions, references or completed records; deletion is deliberately confirmed, traceable where appropriate and limited to eligible objects.
- Dashboard statuses and counts reconcile with underlying records; use the existing decision semantics and clear labels.
- Email test reaches the configured mailbox; actual review notifications are generated only once per qualifying event (or clearly tracked retry); no secrets or raw tokens in notifications/logs.
- Validate private/admin endpoints are inaccessible through the public participant gateway; test mobile flows for confirmation, corrections and decline and regression-test PDF, JSON and combined confirmed copy.
- Document migration, rollback, backup and operational checks. Keep development on `dev`, promote only a tested release to `demo`; preserve existing MSI services and ports. Do not activate production or use real participant materials as part of this release.

## 3. v0.5 — General Verification Templates & Research Workflow

- Project templates: Research Participant Validation, Academic/Expert Review, Administrative Document Confirmation, Training Acknowledgement and General Document Verification.
- Configurable receiver labels (participant, reviewer, validator or recipient), project title, purpose, versioned bilingual declaration, approved confirmation method (acknowledgement, drawn signature or both), and optional authorised organisation logo/branding. Keep the research template and current data backwards compatible. Do not impersonate DocuSign or a certifying authority; avoid unapproved institution branding.
- Custom declarations must be shown before response, versioned/frozen at assignment, present in verification exports, and clearly distinguish confirmation from correction or decline. Never silently alter historic declarations.
- Bulk PDF upload and safe duplication of reusable configurations, with individual recipient assignment, previews and safeguards against misassignment.
- Reissue/resend invitations, outstanding-response reminders and WhatsApp message templates in BM/English; explicit sending controls, non-coercive messaging and expiring individual links. Keep notifications to the researcher; no automatic participant contact until authorised and appropriately configured.
- Project-level status CSV/Excel and a single ZIP export containing secure per-recipient folders, original PDFs, confirmed PDFs (where appropriate), verification PDFs, JSON/audit records and status manifest. Mark unconfirmed records accurately; use safe filenames, controlled access and explicit export intent. Never put sensitive export data in Git.
- Optional scheduled staff summaries and reporting.

## 4. v0.6 — Security and Production Readiness (release gate, not optional)

- Establish distinct DEMO versus production configurations, data stores, users, permissions, storage and backups; never share live data with DEMO.
- Determine and document data-controller/processor roles, authorised hosting, third-party services, transfer/storage locations, approved data retention and security arrangements. Obtain appropriate institutional and research approval before using real research documents or actual participant invitations.
- Add configurable additional identity verification (e.g. a separately delivered PIN where suitable), with minimal data, secure handling, expiry, retry limits and documented limitations. Invitation possession or a PIN alone must not be represented as conclusive identity verification.
- Assess multi-user authorisation and project-level roles before multi-user/organisation use; test access boundaries, authentication/session controls, input/PDF validation, dependency risks and abuse cases.
- Verify protected storage, encryption in transit and suitable protection at rest, secret management, recoverable backups, restore exercises, retention/deletion and incident response procedures. Test external PostgreSQL/S3 integration where deployed.
- Independently test public gateway allowlisting, network/service isolation, end-to-end mobile access without Tailscale, revocation, expiry, replay/concurrency prevention, and access to confidential data. Undertake an appropriate security assessment and risk review.
- Add document integrity verification; consider stronger tamper-evident record signing or qualified digital-signature integration only after determining the relevant legal and operational requirements. A drawn image plus a hash is not a certified digital signature.

## 5. Malaysian law, privacy and ethics considerations

Historical legal reference register retained from 17 December; this documentation update does not constitute a fresh legal review.

These are implementation considerations and must be reassessed for each use context, jurisdiction, data controller and deployment. No current release is represented as PDPA-certified/compliant, legally binding for all purposes, government-authorised or a certified digital-signature service.

| Authority | Relevance |
| --- | --- |
| Personal Data Protection Act 2010 (Act 709), as amended by Act A1727 | Scope concerns personal data in commercial transactions; federal and state governments are excluded by section 3. Neither public-sector employment nor research status establishes a blanket exemption for every deployment. Assess applicability case by case. Sections 7–12 address notice/choice, disclosure, security, retention, integrity and access; where applicable, notice must be available in BM and English. |
| Personal Data Protection (Amendment) Act 2024 (Act A1727) | Consider amended controller/processor obligations, applicable data protection officer requirements and breach notification (including section 12B and current Commissioner guidance). |
| Electronic Commerce Act 2006 (Act 658), section 9 | Electronic signature recognition in covered transactions depends on association with the message, adequate identification/approval and context-appropriate reliability; other legal/form-specific requirements may apply. |
| Digital Signature Act 1997 (Act 562) | Distinguish drawn electronic signatures from digital signatures under the statutory framework; do not use certification claims without satisfying the relevant requirements. |
| UiTM REC Guidelines and post-approval amendment process (2025) | Protect participant rights, dignity and confidentiality, use approved research instruments and check if introducing remote verification/new data processing requires a prior amendment or approval. RedSeal's existence or an earlier study approval does not by itself authorise the new workflow. |

### Primary references (reviewed 17 December 2026)

- [JPDP: Application and Non-Application of Act 709](https://www.pdp.gov.my/en/akta/application-and-non-application-of-the-act/)
- [JPDP: Act 709, 2026 official reprint](https://pdp.gov.my/wp-content/uploads/2026/10/Akta-709-cetakan-semula-2026-BI.pdf)
- [JPDP: Personal Data Protection (Amendment) Act 2024](https://www.pdp.gov.my/en/akta/personal-data-protection-amendment-act-2024/)
- [JPDP: Data Breach Notification Guideline](https://www.pdp.gov.my/ppdpv1/wp-content/uploads/2025/08/GP_DBN_ENG.pdf)
- [Electronic Commerce Act 2006, Act 658](https://www.investmalaysia.gov.my/media/tv5jwefp/electronic-commerce-act-2006.pdf)
- [UiTM REC Guidelines for Researchers, 2025](https://rec.uitm.edu.my/images/forms/5.%20UiTM%20GUIDELINES%20FOR%20REC%20%20RESEARCHERS%202025.pdf)
- [UiTM REC SOP, MR/Exemption/Post-Approval Amendment, 2025](https://rec.uitm.edu.my/images/forms/1.%20Flowchart%20I%20Research%20Ethics%20Approval%20MR%202025.pdf)

## 6. Decisions and constraints

- Product is general-purpose document verification, with research as the first supported specialist use case.
- Research member checking documents must retain exact original versions, traceable corrections, optional agreement and meaningful evidence of the recorded decision.
- Do not add a claim of independent identity verification, scientific validation or statutory certification to the output.
- A suggested public-facing statement is: **Designed with privacy, document integrity and accountable electronic verification in mind.** Treat this as a design aim, not a compliance certification.
- Keep recipient email addresses, real participant information, secrets and unapproved branding out of source control.
- No production activation by roadmap commit. Build, test and promote each release deliberately.
