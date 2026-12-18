# RedSeal public participant DEMO

For synthetic documents only. Public access is explicitly enabled per invitation. Existing invitations default to private and remain unavailable through the public gateway. The new 22-character URL-safe token contains 128 bits of randomness and remains in the browser URL fragment, rather than the HTTP path. Old 43-character invitation tokens continue to work privately.

The gateway serves only the participant route (/r), Next static assets, PDF worker and the three participant API endpoints. It rejects researcher login, dashboard, upload, invitation management and record downloads. It strips cookies and authorisation headers, limits body size and caps overall participant API activity. The backend independently checks the exact public origin and the invitation's public-demo flag. No identity verification or production approval is provided.

## Current deployment and new activation

MSI was reported to have public Funnel configured on HTTPS port 10000 on 17 December, with 443 and 8443 belonging to other services. The v0.4 promotion later failed and the v0.3 image was restored; see [PROJECT_STATUS.md](PROJECT_STATUS.md). Verify the existing configuration and actual reachability first. Do not rerun the activation script for an occupied port or reconfigure a working gateway merely to inspect it.

The following is for a new, explicitly approved synthetic deployment only.

Use the current approved demo release. Inspect existing Tailscale Serve/Funnel configuration; never reset it or reuse an allocated public port. Tailscale Funnel allows HTTPS 443, 8443 and 10000. RedSeal defaults to 8443, separate from existing port 443 services. Its gateway binds only to 127.0.0.1:18084.

```bash
cd ~/redseal
git fetch origin demo
# Use a clean, reviewed checkout matching origin/demo, without overwriting local work.
# Run only after the selected release is confirmed healthy and approved.
bash scripts/enable-public-demo.sh
```

The script refuses occupied ports and prepares a loopback-only gateway. It prints the precise Funnel command, but does not enable public exposure itself. If the script reports port 8443 occupied and port 10000 is free, explicitly use `PUBLIC_HTTPS_PORT=10000 bash scripts/enable-public-demo.sh` before configuring Funnel; if needed choose an unused local gateway port with PUBLIC_GATEWAY_PORT. Do not expose the private researcher port.

Run the printed Funnel command only after confirming the demo contains no real participant materials and unused private links are revoked. Confirm the public root redirects to /r and public /api/login returns 404. Use a device without Tailscale for a complete fictional participant review. In the private dashboard select **Public demo link (synthetic documents only)** when issuing an invitation. The URL format is `https://<tailnet-host>:<approved-HTTPS-port>/r#<22-character-token>` (recorded MSI port: 10000). The fragment is a bearer credential; do not publish a real invitation. Without selecting this option the generated link is private.

To disable RedSeal's public route only, remove that exact Funnel port (e.g. `tailscale funnel --https=8443 off`) and stop just the public gateway. Do not reset the entire Serve/Funnel configuration. Verify status after the change.

```bash
docker compose -p redseal-demo --env-file .env.demo -f compose.demo.yaml -f compose.public-demo.yaml stop public-gateway
```

To disable public link generation as well, remove the REDSEAL_PUBLIC_ORIGIN entry from the private .env.demo file and rebuild/recreate RedSeal using the same volume. Revoke previously issued public invitations individually.

## Testing and limitations

Core, build, gateway allowlist, private/public isolation, scoped HTTP integration and the mobile browser flow through a local synthetic HTTPS fixture passed. A local MSI gateway admin-isolation check and port 10000 activation were reported; verify public reachability and all endpoint boundaries again with Tailscale disabled, including expiry/revocation, private-link denial, confirmation, corrections, decline and receipt. Do not infer external UAT from a local TLS fixture. Never use public demo links for confidential research data until approved data processing, access/identity controls, external security review and production deployment testing are complete. Links are bearer credentials: do not post them publicly or use third-party URL shorteners.
