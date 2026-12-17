# RedSeal public participant DEMO

For synthetic documents only. Public access is explicitly enabled per invitation. Existing invitations default to private and remain unavailable through the public gateway. The new 22-character URL-safe token contains 128 bits of randomness and remains in the browser URL fragment, rather than the HTTP path. Old 43-character invitation tokens continue to work privately.

The gateway serves only the participant route (/r), Next static assets, PDF worker and the three participant API endpoints. It rejects researcher login, dashboard, upload, invitation management and record downloads. It strips cookies and authorisation headers, limits body size and caps overall participant API activity. The backend independently checks the exact public origin and the invitation's public-demo flag. No identity verification or production approval is provided.

## MSI activation

Use the current approved demo release. Inspect existing Tailscale Serve/Funnel configuration; never reset it or reuse an allocated public port. Tailscale Funnel allows HTTPS 443, 8443 and 10000. RedSeal defaults to 8443, separate from existing port 443 services. Its gateway binds only to 127.0.0.1:18084.

```bash
cd ~/redseal
git pull --ff-only origin dev
bash scripts/enable-public-demo.sh
```

The script refuses occupied ports and prepares a loopback-only gateway. It prints the precise Funnel command, but does not enable public exposure itself. If the script reports port 8443 occupied and port 10000 is free, explicitly use `PUBLIC_HTTPS_PORT=10000 bash scripts/enable-public-demo.sh` before configuring Funnel; if needed choose an unused local gateway port with PUBLIC_GATEWAY_PORT. Do not expose the private researcher port.

Run the printed Funnel command only after confirming the demo contains no real participant materials and unused private links are revoked. Confirm the public root redirects to /r and public /api/login returns 404. Use a device without Tailscale for a complete fictional participant review. In the private dashboard select **Public demo link (synthetic documents only)** when issuing an invitation. The URL format is `https://<tailnet-host>:8443/r#<22-character-token>`. Without selecting this option the generated link is private.

To disable RedSeal's public route only, remove that exact Funnel port (e.g. `tailscale funnel --https=8443 off`) and stop just the public gateway. Do not reset the entire Serve/Funnel configuration. Verify status after the change.

```bash
docker compose -p redseal-demo --env-file .env.demo -f compose.demo.yaml -f compose.public-demo.yaml stop public-gateway
```

To disable public link generation as well, remove the REDSEAL_PUBLIC_ORIGIN entry from the private .env.demo file and rebuild/recreate RedSeal using the same volume. Revoke previously issued public invitations individually.

## Testing and limitations

Core, build, gateway allowlist, private/public isolation, scoped HTTP integration and the mobile browser flow through a local synthetic HTTPS fixture passed. The self-hosted gateway, Tailscale TLS configuration and actual public reachability must still be checked on MSI. Never use public demo links for confidential research data until approved data processing, access/identity controls, external security review and production deployment testing are complete. Links are bearer credentials: do not post them publicly or use third-party URL shorteners.
