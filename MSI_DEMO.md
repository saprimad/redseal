# MSI Server: isolated RedSeal demonstration

This deployment is a synthetic-data preview of the current MVP. It uses the embedded PGlite database and private filesystem storage in a Docker volume, not the untested external PostgreSQL/S3 deployment. Do not upload actual research documents or send real participant invitations. The optional opt-in public participant-only gateway is for synthetic data; never expose the researcher workspace.

## Existing MSI deployment — inspect first

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for the 17 December v0.4 failed startup and recorded v0.3 rollback. Do not recreate the service, delete volumes, or rerun Funnel activation merely to check status. Use the read-only commands in [AUTO_UPDATE.md](AUTO_UPDATE.md), alongside `tailscale serve status` and `tailscale funnel status`. The existing RedSeal public port was reported as 10000; preserve other applications on 443 and 8443. Confirm the current private dashboard port from service configuration, not historical examples.

## Fresh isolated installation only

From the MSI Linux shell, check that the proposed host port 18082 is not already in use:

```bash
ss -ltn | grep ':18082 ' || true
```

If the port is in use, stop and choose an unused port. Clone the approved DEMO branch into a new folder only after a tested healthy revision is available; the current recorded demo head f057f59 is unsuitable for a fresh deployment until the packaging incident is resolved:

```bash
cd ~
git clone -b demo https://github.com/saprimad/redseal.git redseal
cd redseal
```

If the directory already exists, inspect its branch and working-tree status instead of overwriting it.

Create private local configuration once (do not overwrite an existing file). Replace the placeholders in the example below before running it:

```bash
(umask 077; set -o noclobber; cat > .env.demo <<EOF
REDSEAL_BIND_IP=<your-tailnet-ip>
REDSEAL_DEMO_PORT=18082
REDSEAL_ORIGIN=http://<your-tailnet-ip>:18082
RESEARCHER_PASSWORD=$(openssl rand -hex 12)
SESSION_SECRET=$(openssl rand -hex 32)
EOF
)
```

Replace both placeholders with the actual private bind IP using `tailscale ip -4` before running Compose. Do not expose the researcher app. See [PUBLIC_DEMO.md](PUBLIC_DEMO.md) for separately approved public participant gateway activation.

```bash
docker compose -p redseal-demo --env-file .env.demo -f compose.demo.yaml up -d --build
docker compose -p redseal-demo --env-file .env.demo -f compose.demo.yaml ps
docker compose -p redseal-demo --env-file .env.demo -f compose.demo.yaml logs --tail=60
```

From your own Tailscale-connected device open the configured origin. Retrieve the password privately on the MSI terminal:

```bash
grep '^RESEARCHER_PASSWORD=' .env.demo
```

Do not paste the password or session secret into chat or share them. Create a fictional project and upload a synthetic PDF only.

Stop the demo without removing the data volume:

```bash
docker compose -p redseal-demo --env-file .env.demo -f compose.demo.yaml down
```

Never run a global Docker prune or use `down -v` unless intentional; the latter removes the demo data volume. Other MSI Compose projects are not part of this deployment.

## Isolated Docker hotfix validation (pending)

1. Record the exact dev candidate SHA, current DEMO container/image and health, failed-release marker and timer state. Preserve rollback image and take a restorable synthetic backup before any existing-volume migration.
2. In a separate temporary worktree at the reviewed hotfix revision, build a uniquely tagged image under restrictive file permissions matching the updater. Do not change the existing checkout, running service or gateway.
3. Start a separate non-root test container with a fresh isolated synthetic data directory, privately generated test password/secret and no public ingress, existing volume or external SMTP. Probe the app's root response from inside the container; verify it can initialise the database and read build files without EACCES. Remove only that temporary container/image/worktree when done.
4. Record the precise SHA, image/startup/health results and synthetic smoke findings. If unsuccessful, leave the running v0.3 service alone. If successful, request approval to promote the exact tested candidate; monitor the updater, verify the running release label and actual external mobile flow. Keep the original image and synthetic backup available for rollback.

Do not use a global prune, blanket chmod, network reset, or the existing live DEMO volume for this probe.

## Verification status

Recorded local build, 12 tests, HTTP, mobile/management browser, synthetic v0.3 migration and mocked updater rollback passed before promotion. The actual MSI v0.4 startup failed; the previous v0.3 image was restored. The hotfix remains unverified on MSI at this review. Production is not approved.
