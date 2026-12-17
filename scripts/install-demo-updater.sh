#!/usr/bin/env bash
set -euo pipefail
umask 077
repo="$(cd "${1:-$HOME/redseal}" && pwd)"
[[ -f "$repo/.env.demo" && -f "$repo/scripts/demo-auto-update.sh" ]] || { echo "RedSeal demo configuration or updater not found"; exit 1; }
command -v docker >/dev/null
command -v flock >/dev/null
command -v systemctl >/dev/null
systemctl --user show-environment >/dev/null
mkdir -p "$HOME/.local/bin" "$HOME/.config/systemd/user"
install -m 700 "$repo/scripts/demo-auto-update.sh" "$HOME/.local/bin/redseal-demo-auto-update"
cat > "$HOME/.config/systemd/user/redseal-demo-update.service" <<UNIT
[Unit]
Description=Update the approved RedSeal DEMO release only

[Service]
Type=oneshot
Environment=PATH=/usr/local/bin:/usr/bin:/bin
ExecStart=%h/.local/bin/redseal-demo-auto-update "$repo"
TimeoutStartSec=30min
UNIT
cat > "$HOME/.config/systemd/user/redseal-demo-update.timer" <<'UNIT'
[Unit]
Description=Check RedSeal DEMO releases every five minutes

[Timer]
OnCalendar=*:0/5
Persistent=true
Unit=redseal-demo-update.service

[Install]
WantedBy=timers.target
UNIT
systemctl --user daemon-reload
systemctl --user enable --now redseal-demo-update.timer
echo "Timer enabled. For unattended operation after logout, confirm lingering:"
loginctl show-user "$(id -un)" -p Linger || true
echo "If Linger=no, run: loginctl enable-linger $(id -un)"
echo "Run first check: systemctl --user start redseal-demo-update.service"
echo "View log: journalctl --user -u redseal-demo-update.service -n 60 --no-pager"
