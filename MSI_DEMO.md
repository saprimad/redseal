# MSI Server: isolated RedSeal demonstration

This deployment is a synthetic-data preview of the current MVP. It uses the embedded PGlite database and private filesystem storage in a Docker volume, not the untested external PostgreSQL/S3 deployment. Do not upload actual research documents, expose public links, or send real participant invitations.

## Start the service

From the MSI Linux shell, check that the proposed host port 18082 is not already in use:

```bash
ss -ltn | grep ':18082 ' || true
```

If the port is in use, stop and choose an unused port. Clone the development branch into a new folder:

```bash
cd ~
git clone -b dev https://github.com/saprimad/redseal.git redseal
cd redseal
```

If the directory already exists, inspect its branch and working-tree status instead of overwriting it.

Create private local configuration once (do not overwrite an existing file):

```bash
(umask 077; set -o noclobber; cat > .env.demo <<EOF
REDSEAL_BIND_IP=100.75.100.25
REDSEAL_DEMO_PORT=18082
REDSEAL_ORIGIN=http://100.75.100.25:18082
RESEARCHER_PASSWORD=$(openssl rand -hex 12)
SESSION_SECRET=$(openssl rand -hex 32)
EOF
)
```

The bind IP is the example MSI Tailscale IPv4 address. Verify it using `tailscale ip -4`; update both the bind IP and origin if it differs. Do not publish using Tailscale Funnel or other public ingress in this demo.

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

## Verification status

The application was previously tested locally with synthetic data (core, HTTP and mobile browser tests). The Docker image and actual MSI deployment still require validation on the target server. No production or public exposure has been configured.
