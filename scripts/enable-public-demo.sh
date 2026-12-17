#!/usr/bin/env bash
# Synthetic DEMO only. Prepares a loopback-only gateway; does not change Funnel itself.
set -euo pipefail
cd "${1:-$HOME/redseal}"
umask 077
[[ -f .env.demo && -f compose.demo.yaml && -f compose.public-demo.yaml ]] || { echo "Missing RedSeal demo configuration"; exit 1; }
git fetch --no-tags origin refs/heads/demo:refs/remotes/origin/demo
if ! git diff --quiet HEAD refs/remotes/origin/demo -- || [[ -n "$(git status --porcelain)" ]]; then
 echo "Local files do not match the approved DEMO release; stop and review."
 exit 1
fi
port="${PUBLIC_HTTPS_PORT:-8443}"
gateway_port="${PUBLIC_GATEWAY_PORT:-18084}"
case "$port" in 8443|10000) ;; *) echo "Only 8443 or 10000 allowed; 443 reserved for existing service";exit 1;; esac
[[ "$gateway_port" =~ ^[0-9]+$ ]] && ((gateway_port>=1024&&gateway_port<=65535)) || { echo "Invalid gateway port";exit 1; }
host="$(tailscale status --json | node -e 'let s="";process.stdin.on("data",b=>s+=b);process.stdin.on("end",()=>{const n=JSON.parse(s).Self?.DNSName;if(!n||!n.endsWith(".ts.net."))process.exit(1);console.log(n.slice(0,-1))})')"
[[ "$host" =~ ^[a-zA-Z0-9.-]+\.ts\.net$ ]] || { echo "Invalid tailnet hostname";exit 1; }
origin="https://$host:$port"
serve_status="$(tailscale serve status)"
funnel_status="$(tailscale funnel status)"
status="$serve_status"$'\n'"$funnel_status"
if grep -Eq "(:$port([^0-9]|$)|\b$port\b)" <<< "$status"; then
 echo "HTTPS port $port is already configured; inspect Tailscale status before continuing.";exit 1
fi
if [[ -n "$(ss -H -ltn "sport = :$gateway_port")" ]]; then echo "Local port $gateway_port already in use";exit 1;fi
if [[ -n "$(ss -H -ltn "sport = :$port")" ]]; then echo "HTTPS port $port already in use";exit 1;fi
# Do not interrupt an active automatic deployment.
if systemctl --user is-active --quiet redseal-demo-update.service; then echo "Auto-update is running. Retry when it finishes.";exit 1;fi
timer_was_active=false
if systemctl --user is-active --quiet redseal-demo-update.timer; then
 systemctl --user stop redseal-demo-update.timer
 timer_was_active=true
fi
restore_timer(){ if [[ "$timer_was_active" == true ]]; then systemctl --user start redseal-demo-update.timer || true;fi; }
trap restore_timer EXIT
# Recheck after stopping the timer, to avoid racing a queued deployment.
if systemctl --user is-active --quiet redseal-demo-update.service; then echo "Auto-update is running. Retry when it finishes.";exit 1;fi
if grep -q '^REDSEAL_PUBLIC_ORIGIN=' .env.demo; then
 if ! grep -Fxq "REDSEAL_PUBLIC_ORIGIN=$origin" .env.demo;then echo "Existing public origin differs; inspect configuration manually.";exit 1;fi
else printf '\nREDSEAL_PUBLIC_ORIGIN=%s\n' "$origin" >> .env.demo;fi
if grep -q '^REDSEAL_GATEWAY_PORT=' .env.demo; then
 if ! grep -Fxq "REDSEAL_GATEWAY_PORT=$gateway_port" .env.demo;then echo "Existing gateway port differs; inspect configuration manually.";exit 1;fi
else printf 'REDSEAL_GATEWAY_PORT=%s\n' "$gateway_port" >> .env.demo;fi
chmod 600 .env.demo
# Use the same named volume and Compose project; no reset or volume deletion.
docker compose -p redseal-demo --env-file .env.demo -f compose.demo.yaml up -d --build --no-deps --wait --wait-timeout 180 redseal
docker compose -p redseal-demo --env-file .env.demo -f compose.demo.yaml -f compose.public-demo.yaml up -d --no-deps public-gateway
for attempt in $(seq 1 30); do
 if curl -fsS "http://127.0.0.1:$gateway_port/r" >/dev/null 2>&1;then break;fi
 sleep 1
done
curl -fsS "http://127.0.0.1:$gateway_port/r" >/dev/null
code="$(curl -sS -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$gateway_port/api/login")"
[[ "$code" == 404 ]] || { echo "Public gateway admin isolation check failed. Do not enable Funnel.";exit 1; }
echo "Public DEMO gateway ready on loopback. Funnel is not enabled yet."
echo "After confirming only synthetic documents will be shared, run:"
echo "tailscale funnel --bg --https=$port http://127.0.0.1:$gateway_port"
echo "Public review origin: $origin"
