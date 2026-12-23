# RedSeal

**Remote Research Document Verification**

Review. Confirm. Seal.

RedSeal is a self-hosted, mobile-friendly platform for researchers to invite participants to review and confirm research documents remotely. It supports participant validation (including transcript or interview-summary review, where appropriate) without requiring participant accounts or AI.

## MVP scope

### Researcher workspace
- Create a project and register participants using pseudonymous participant IDs.
- Upload PDF documents and create immutable document versions.
- Assign documents to participants and generate individual, expiring review links.
- Select acknowledgement, handwritten electronic signature, or both.
- Monitor invitations and review decisions; revoke or reissue invitations.
- Review correction requests and issue revised documents without overwriting prior records.
- Export a PDF verification record and a project-level status report.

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

## Planned signing and digital trust roadmap

RedSeal aims to support two distinct signing modes while retaining its self-hosted, participant-centred research verification workflow. These are proposed capabilities, not a statement of current implementation or regulatory certification.

| | RedSeal Standard | RedSeal Certified |
|---|---|---|
| Primary use | Research member checking and routine acknowledgements | Workflows requiring certificate-based digital signatures under Malaysian law |
| Participant confirmation | Explicit acknowledgement and optional electronic handwritten signature | Explicit signing intent and identity verification appropriate to the certificate provider |
| Authentication | Expiring invitation and configurable additional verification (e.g. email OTP) | Provider-approved identity proofing and signer authentication |
| Document integrity | Immutable version, SHA-256 hash, tamper-evident audit record and optional platform cryptographic seal | Individually attributable certificate-based PDF signature, document integrity verification and audit record |
| PDF output | Verification record; optional self-hosted cryptographic seal | Planned PAdES-compatible signature with certificate chain, revocation checking and trusted timestamp where applicable |
| External provider | Not required for core signing workflow | Malaysian licensed Certification Authority (CA) / compatible remote-signing provider |
| Cost model | No additional signature software licence fee for self-hosted core features; hosting, email delivery and other operating costs may apply | Provider-dependent certificate, signing, identity verification and/or API fees |
| Status | Proposed enhancement | Future optional integration |

### Malaysian legal framework

- **Electronic signature:** Section 9 of the [Electronic Commerce Act 2006 (Act 658)](https://www.kpdn.gov.my/images/2024/awam/akta/kpdn/Act%20658.pdf) sets requirements for electronic signatures in applicable commercial transactions, including identification, approval and reliability appropriate to the circumstances.
- **Digital signature:** Section 62 of the [Digital Signature Act 1997 (Act 562)](https://lom.agc.gov.my/ilims/upload/portal/akta/LOM/EN/Act%20562.pdf) provides for legally binding digital signatures when its conditions are met, including verification against a valid certificate issued by a licensed CA, the signer's intention to sign, and other statutory conditions.
- **Important distinction:** A handwritten signature image, OTP, SHA-256 document hash or self-signed certificate alone does not establish compliance with Act 562. A platform-generated cryptographic seal can evidence document integrity and the platform's attestation, but is not the participant's own certificate-based digital signature.
- RedSeal is intended to remain a signing and verification platform rather than operate as a CA. RedSeal Certified would rely on a licensed CA for applicable certificate issuance and trust services.
- Research use must remain consistent with the approved ethics protocol, institutional requirements, privacy obligations and the participant's freedom to decline. The Electronic Commerce Act is not assumed to govern every research interaction; regulatory applicability and compliance must be assessed before production use or any compliance claim.

### Proposed signing architecture

```mermaid
flowchart TD
    A[Immutable document version] --> B[Participant reviews document]
    B --> C[Authentication and explicit confirmation]
    C --> D{Signing mode}
    D -->|Standard| E[Electronic signature or acknowledgement]
    E --> F[Hash, audit record and optional platform seal]
    D -->|Certified| G[Licensed CA and signer-controlled authorisation]
    G --> H[Certificate-based PAdES PDF signature]
    H --> I[Certificate and revocation validation; trusted timestamp if applicable]
    F --> J[Verification record and receipt]
    I --> J
```

Certified signing should bind the signer to the exact document being approved, avoid exposing or centralising participants' private keys in the application, and make the resulting PDF independently verifiable. The verification interface must distinguish between electronic acknowledgement, a platform seal, and an individual certificate-based digital signature. Do not treat a PDF viewer's trust status as proof of statutory compliance.

### Development plan (proposed version targets)

| Target | Scope |
|---|---|
| v0.4 | Configurable identity verification, explicit signing intent, strengthened audit trail and consent-aware event logging |
| v0.5 | Self-hosted cryptographic document sealing, secure signing-key storage and tamper detection |
| v0.6 | PAdES-compatible PDF signing and validation; evaluate trusted timestamp and long-term validation support |
| v1.0 | Optional licensed-CA integration, provider-approved signer authorisation, certificate lifecycle and revocation validation, legal and security review |

These version numbers are planning targets and may change. Each milestone requires verification and tests before it is considered complete. Certified-mode release additionally depends on provider onboarding, a suitable API or integration agreement, institutional approval where needed and compliance review.

### Cost and provider options

The Standard mode is intended to use open-source cryptographic and PDF-signing components wherever suitable, with no additional per-signature software licence fee. Hosting, key protection, email/SMS delivery, independent security review and trusted timestamp services may still incur costs.

Potential Malaysian trust-service providers to evaluate:

- [POS Digicert](https://www.posdigicert.com.my/) — [SignMe remote-signing and integration options](https://www.posdigicert.com.my/solution-and-services/signme).
- [MSC Trustgate](https://www.msctrustgate.com/) — certificate and trust services.
- [SigningCloud](https://signingcloud.com/my/pricing/) — an example of a commercial signing platform with published digital-signing and eKYC add-ons.

Illustrative published prices (MYR; not RedSeal pricing or negotiated API quotations):

| Example | Published price |
|---|---:|
| SigningCloud per-signature DSA add-on (free plan) | RM3.50 |
| SigningCloud eKYC add-on (free plan) | RM3.50 |
| POS Digicert individual roaming certificate, one month (example eSPA/HIMS project quotation) | RM35 |
| POS Digicert individual roaming certificate, one year (example eSPA/HIMS project quotation) | RM100 |

Sources: [SigningCloud pricing](https://signingcloud.com/my/pricing/) and [KPKT HIMS published example POS Digicert quotation, 3 November 2025](https://hims.kpkt.gov.my/pdf/UserManualPemaju/PDSB/Purchasing_Digital_Certificate_Quota_HIMS_BM.pdf). Pricing and provider terms are subject to change; confirm licence status, certificate type, suitability for the intended document, identity verification, integration arrangements, taxes and all recurring costs directly with the provider before implementation.

**Recommended priority:** build and validate RedSeal Standard for research member checking first. Keep Certified mode optional, so participants are not forced into a paid certificate workflow where it is neither required nor appropriate.

## Development milestones

1. Project setup, data model and researcher authentication.
2. Document upload, document hashing, versioning and individual invitation generation.
3. Bilingual mobile participant portal and confirmation methods.
4. Correction workflow, dashboard, verification records and PDF export.
5. End-to-end tests, access-control tests and synthetic-data demo.
6. Deployment and researcher acceptance testing before any real research data is used.

## Status

Planning / pre-MVP. No production application or verification service has been implemented yet.
