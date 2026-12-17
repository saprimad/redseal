#!/usr/bin/env bash
# Mocked Docker test: builds and rollout commands only; does not access a live Docker daemon.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export HOME="$tmp/home" XDG_STATE_HOME="$tmp/state" MOCK_LOG="$tmp/docker.log" MOCK_RELEASE="" MOCK_MODE=success
mkdir -p "$HOME" "$tmp/bin"
actual_path="$PATH"; export PATH="$tmp/bin:$PATH"
cat > "$tmp/bin/docker" <<'MOCK'
#!/usr/bin/env bash
set -eu
printf '%s\n' "$*" >> "$MOCK_LOG"
if [[ "$1" == ps ]]; then echo container123; exit 0; fi
if [[ "$1" == inspect ]]; then
 if [[ "$3" == '{{.Image}}' ]]; then echo sha256:old-image; else echo "$MOCK_RELEASE"; fi
 exit 0
fi
if [[ "$1" == image ]]; then exit 0; fi
if [[ "$1" == compose ]]; then
 if [[ " $* " == *" build redseal "* ]]; then [[ "$MOCK_MODE" != build_fail ]]; exit; fi
 if [[ " $* " == *" up "* ]]; then
  if [[ "$MOCK_MODE" == health_fail && " $* " == *".release.compose.yaml"* ]]; then exit 1; fi
  exit 0
 fi
fi
exit 2
MOCK
chmod +x "$tmp/bin/docker"
git init -q --bare "$tmp/origin.git"
git clone -q "$tmp/origin.git" "$HOME/redseal"
cd "$HOME/redseal"
git config user.name 'Synthetic test'
git config user.email 'synthetic@example.invalid'
git checkout -qb demo
printf 'services:\n  redseal:\n    build: .\n' > compose.demo.yaml
printf 'FROM synthetic\n' > Dockerfile
git add compose.demo.yaml Dockerfile
git commit -qm 'synthetic demo release'
git push -q origin demo
printf 'DEMO_ONLY=yes\n' > .env.demo
# Successful update builds and performs only the named service rollout.
bash "$root/scripts/demo-auto-update.sh" "$HOME/redseal"
grep -q 'build redseal' "$MOCK_LOG"
grep -q -- '--wait --wait-timeout 180 redseal' "$MOCK_LOG"
! grep -q -E 'down|prune| -v ' "$MOCK_LOG"
test -f "$XDG_STATE_HOME/redseal-demo/last-good-compose.yaml"
export MOCK_RELEASE="$(git rev-parse HEAD)"
: > "$MOCK_LOG"
bash "$root/scripts/demo-auto-update.sh" "$HOME/redseal"
! grep -q 'build redseal' "$MOCK_LOG"
# A failing build never calls compose up.
git commit -q --allow-empty -m 'synthetic failing build';git push -q origin demo
export MOCK_MODE=build_fail
: > "$MOCK_LOG"
if bash "$root/scripts/demo-auto-update.sh" "$HOME/redseal"; then exit 1; fi
! grep -q ' up ' "$MOCK_LOG"
test "$(cat "$XDG_STATE_HOME/redseal-demo/failed-release")" = "$(git rev-parse HEAD)"
: > "$MOCK_LOG"
bash "$root/scripts/demo-auto-update.sh" "$HOME/redseal"
! grep -q 'build redseal' "$MOCK_LOG"
# A candidate health failure attempts old-image rollback once.
git commit -q --allow-empty -m 'synthetic failed health check';git push -q origin demo
export MOCK_MODE=health_fail
: > "$MOCK_LOG"
if bash "$root/scripts/demo-auto-update.sh" "$HOME/redseal"; then exit 1; fi
grep -q 'rollback.compose.yaml.* up ' "$MOCK_LOG"
test "$(cat "$XDG_STATE_HOME/redseal-demo/failed-release")" = "$(git rev-parse HEAD)"
echo 'Mocked updater tests passed: successful rollout, unchanged release, failed build, suppression, attempted rollback'
