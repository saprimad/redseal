# RedSeal development instructions

## Product boundaries
- Build a remote research-document review and confirmation platform, not a CAQDAS system.
- Do not add AI, external AI services, automated document interpretation or automated participant decisions.
- Follow the MVP, architecture and privacy requirements in README.md. Treat proposed technology choices as defaults, not a reason to over-engineer.
- Provide English (British spelling) and Bahasa Melayu interfaces from the start. Keep the participant workflow mobile-first, accessible and easy to understand.
- Support acknowledgement, drawn electronic signature, or both as researcher-configurable methods. Do not call a drawn signature a cryptographic digital signature.
- Allow correction requests and declining confirmation without coercion.

## Research data safeguards
- Never commit actual participants' documents, names, contact details, signatures, access tokens or credentials. Use fictional data exclusively for development, testing and demos.
- Never include confidential document contents or secrets in logs, URLs, error reports or telemetry.
- Enforce server-side authorisation for every document retrieval, assignment, invitation and verification action.
- Version document bytes immutably and link each completed decision to the exact document SHA-256 hash and version.
- Record corrections, invitation revocations and decisions with traceable events; do not silently replace completed reviews. Respect approved retention and withdrawal policies.
- Do not deploy a real-data service, send participant invitations or import real research documents until the researcher explicitly approves the deployment and data-handling arrangements.

## Implementation and validation
- Inspect PROJECT_STATUS.md and DEVELOPMENT_PROGRESS.md before altering release state. Use ROADMAP.md for outstanding work; distinguish branch heads from running revisions.
- The MSI updater watches demo, including documentation-only commits. Keep documentation work off demo; do not promote an untested hotfix or modify live deployment as part of a documentation update.
- Develop incrementally in a development branch; protect main from unreviewed changes.
- Add and run automated tests for cross-participant access denial, expired/revoked invitations, duplicate submissions, document versioning, correction/reissue flows, upload validation and bilingual mobile usability.
- Keep secrets in environment variables; provide a documented example configuration without real credentials.
- Document local setup, migrations, test commands, backup/restore, and deployment prerequisites.
- Clearly distinguish a demo, a tested implementation and production readiness. Never claim that a participant confirmation guarantees scientific validity or legal identity.
- Report what was changed, test results, unresolved risks and any assumptions made before merging or deploying.
