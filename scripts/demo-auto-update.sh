#!/usr/bin/env bash
# Only the tested DEMO release branch. Never use this for production/research data.
set -euo pipefail
umask 077
repo="${1:-$HOME/redseal}"
state="${XDG_STATE_HOME:-$HOME/.local/state}/redseal-demo"
mkdir -p "$state"
exec 9>"$state/update.lock"
if ! flock -n 9; then exit 0; fi
log(){ printf '%s %s\n' "$(date --iso-8601=seconds)" "$*"; }
[[ -d "$repo/.git" && -f "$repo/.env.demo" && -f "$repo/compose.demo.yaml" ]] || { log "Missing RedSeal repo or private demo configuration"; exit 1; }
export GIT_TERMINAL_PROMPT=0
# Never start a deliberately stopped project.
mapfile -t containers < <(docker ps -q --filter label=com.docker.compose.project=redseal-demo --filter label=com.docker.compose.service=redseal)
if (( ${#containers[@]} != 1 )); then log "Expected one running demo container; skipped"; exit 0; fi
container="${containers[0]}"
running_image="$(docker inspect --format '{{.Image}}' "$container")"
running_release="$(docker inspect --format '{{index .Config.Labels "io.redseal.release"}}' "$container")"
git -C "$repo" fetch --no-tags origin refs/heads/demo:refs/remotes/origin/demo
target="$(git -C "$repo" rev-parse refs/remotes/origin/demo)"
[[ "$target" =~ ^[a-f0-9]{40}$ ]] || { log "Invalid release revision"; exit 1; }
if [[ "$running_release" == "$target" ]]; then exit 0; fi
if [[ -f "$state/failed-release" && "$(cat "$state/failed-release")" == "$target" ]]; then
 log "Release previously failed; waiting for a new release or explicit retry"; exit 0
fi
# A failed build does not replace the running container.
work="$(mktemp -d "$state/worktree.XXXXXX")"
cleanup(){
 git -C "$repo" worktree remove --force "$work" >/dev/null 2>&1 || true
 # Directory was allocated for this deployment only; remove it only if empty.
 rmdir "$work" >/dev/null 2>&1 || true
}
trap cleanup EXIT
git -C "$repo" worktree add --detach "$work" "$target" >/dev/null
if [[ ! -f "$work/compose.demo.yaml" || ! -f "$work/Dockerfile" ]]; then log "Invalid demo release"; exit 1; fi
candidate="redseal-demo-release:$target"
cat > "$work/.release.compose.yaml" <<YAML
services:
  redseal:
    image: $candidate
    labels:
      io.redseal.release: "$target"
YAML
compose=(docker compose -p redseal-demo --env-file "$repo/.env.demo" -f "$work/compose.demo.yaml" -f "$work/.release.compose.yaml")
log "Building demo release ${target:0:12}"
if ! "${compose[@]}" build redseal; then
 printf '%s\n' "$target" > "$state/failed-release"
 log "Build failed; existing container untouched"
 exit 1
fi
# Retain the exact image that was running before switching.
docker image tag "$running_image" redseal-demo-rollback:previous
previous_base="$state/last-good-compose.yaml"
if [[ ! -f "$previous_base" ]]; then cp "$repo/compose.demo.yaml" "$previous_base"; fi
cat > "$state/rollback.compose.yaml" <<YAML
services:
  redseal:
    image: redseal-demo-rollback:previous
    labels:
      io.redseal.release: "${running_release:-manual}"
YAML
rollback=(docker compose -p redseal-demo --env-file "$repo/.env.demo" -f "$previous_base" -f "$state/rollback.compose.yaml")

log "Switching DEMO container; mounted demo volume is retained"
if "${compose[@]}" up -d --no-build --no-deps --wait --wait-timeout 180 redseal; then
 cp "$work/compose.demo.yaml" "$previous_base.tmp"
 mv "$previous_base.tmp" "$previous_base"
 rm -f "$state/failed-release"
 log "Demo release healthy: ${target:0:12}"
else
 printf '%s\n' "$target" > "$state/failed-release"
 log "Release health check failed; attempting to restore previous image"
 if "${rollback[@]}" up -d --no-build --no-deps --wait --wait-timeout 180 redseal; then
  log "Previous demo image restored"
 else
  log "ROLLBACK FAILED: inspect redseal-demo before retrying"
 fi
 exit 1
fi
