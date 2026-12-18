# RedSeal visual documentation

Five standalone, editable SVG diagrams are provided for technical documentation, research presentations and future manuscript preparation. They describe the audited v0.4.0-dev.1 source and recorded deployment state as of 18–19 December 2026, not a new release or independent validation.

All diagrams use fictional/generic labels; no actual participant credentials, documents or identifying data are shown.

## Figure 1. Software workflow

![Document verification workflow](01-redseal-workflow.svg)

A researcher assigns a PDF version and issues an expiring invitation. The recipient reviews the exact document and chooses confirmation, correction or decline. All saved responses are recorded; acknowledgement/signature requirements apply to confirmation, and correction requests require comments. A revision requires a new version and invitation. The derived confirmed PDF is restricted to confirmed responses.

## Figure 2. Self-hosted architecture

![RedSeal logical architecture](02-system-architecture.svg)

The private researcher origin and optional public participant gateway are separated. The gateway allows the participant interface and restricted API operations only. Next.js delegates to the verification service, embedded PGlite and private filesystem. v0.4 includes additional project/export and outbox services; SMTP is disabled unless privately configured. External PostgreSQL/S3 adapters are not production-validated.

**Source:** [API route](../../app/api/%5B...path%5D/route.ts), [service](../../lib/core.mjs), [database](../../lib/db.mjs), [gateway](../../scripts/public-gateway.mjs), [Compose](../../compose.demo.yaml).

## Figure 3. Evidence provenance

![Version, invitation and review lineage](03-evidence-provenance.svg)

The logical data model binds one document version to each invitation and permits at most one saved review per invitation. The original bytes are checked against their SHA-256 when fetched and when creating a confirmed copy. The exported records reference stored evidence and events; the hash is not independent proof of participant identity.

**Source:** [database schema](../../lib/db.mjs), [verification service](../../lib/core.mjs), [PDF export](../../lib/verification-pdf.mjs), [project export](../../lib/project-export.mjs).

## Figure 4. Controlled DEMO release lifecycle

![DEMO update and rollback](04-demo-release-lifecycle.svg)

The owner approves a tested candidate before promotion to the DEMO branch. A five-minute updater builds a commit-tagged image, retains the previous image and attempts rollback if startup/health fails. Image rollback does not reverse database migrations. The last recorded v0.4 startup failed and the previous v0.3 image was restored; the DEV Docker packaging fix awaits isolated MSI validation.

**Source:** [updater](../../scripts/demo-auto-update.sh), [status register](../../PROJECT_STATUS.md), [operations guide](../../AUTO_UPDATE.md).

## Figure 5. Research member-checking use case

![Illustrative member-checking workflow](05-research-member-checking.svg)

RedScribe or manual transcription may be used independently before researcher review and preparation of a pseudonymous member-checking PDF. RedSeal records a participant's decision; subsequent revision, interpretation and reporting remain human-led. No automated RedScribe, RedScrap or NVivo integration is implied. Real research use depends on approval and production security/data-handling gates.

## Interpretation and maintenance

- Maroon: principal verification or release processing. Blue: recipient access or private source bytes. Amber: conditional action, correction, unverified/manual or failure path. Green: a confirmed or healthy outcome. Dashed lines indicate conditional paths.
- These are logical diagrams, not screenshots, a penetration test, legal opinion or evidence of current network reachability.
- Preserve the SVG source and update the captions/status when behaviour or release evidence changes.
- See [PROJECT_STATUS.md](../../PROJECT_STATUS.md) for the release evidence and [ROADMAP.md](../../ROADMAP.md) for pending scope.
