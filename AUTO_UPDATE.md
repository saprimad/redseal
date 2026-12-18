# Automatic DEMO updates on the MSI server

The updater monitors `origin/demo`, not `dev` or `main`. Only promote a reviewed release to demo after tests pass. It checks every five minutes without changing the checked-out development branch. It builds an immutable commit-tagged image in a temporary Git worktree; failed builds leave the running container untouched. On failed startup/health check it attempts image rollback. Failed commits will not be retried until a new release is promoted or the operator explicitly clears the failed-release marker.

The process operates only on the existing `redseal-demo` Compose project and retains its named volume; it does not change other containers, use global prune, expose public access or send invitations. It skips a deliberately stopped demo. Automatic image rollback cannot undo incompatible database migrations, so this is a synthetic-data-only deployment; do not use for participant data or production. Old images are retained and may need manual, scoped cleanup. The HTTP health check is not a full application UAT.

## Recorded deployment incident (17 December 2026)

Promotion f057f59 was built but failed startup with EACCES on /app/package.json; the updater restored the former v0.3 image. The dev Dockerfile fix builds/runs as node and sets source ownership explicitly. The fix has not passed an isolated MSI runtime probe. See [PROJECT_STATUS.md](PROJECT_STATUS.md) and [MSI_DEMO.md](MSI_DEMO.md). Do not clear the failed-release marker to retry f057f59 or push docs to demo just to trigger another deployment.

## Install once on MSI

From the existing private SSH session:

```bash
cd ~/redseal
git fetch origin
# Inspect branch and script revision; use the approved updater version.
bash scripts/install-demo-updater.sh
loginctl show-user "$(id -un)" -p Linger
```

If Linger=no, enable the current user's services after logout using `loginctl enable-linger "$(id -un)"`; if your server requires administrator authorisation, explicitly run `sudo loginctl enable-linger "$(id -un)"`. This affects the current user's systemd manager, not other users.

Run the first check and inspect status:

```bash
systemctl --user start redseal-demo-update.service
systemctl --user list-timers redseal-demo-update.timer
journalctl --user -u redseal-demo-update.service -n 60 --no-pager
```

After every approved change, promote the exact tested commit to `demo` via a normal reviewed Git workflow (no force push). Updates on dev alone do not deploy. The installed local updater is a stable copy, so changes to the updater itself require explicit reinstallation.

## Read-only status checks

```bash
systemctl --user list-timers redseal-demo-update.timer
journalctl --user -u redseal-demo-update.service -n 100 --no-pager
docker ps --filter label=com.docker.compose.project=redseal-demo --format '{{.Names}} {{.Image}} {{.Status}}'
container=$(docker ps -q --filter label=com.docker.compose.project=redseal-demo --filter label=com.docker.compose.service=redseal)
if [ -n "$container" ]; then
  docker inspect --format '{{.Image}} {{index .Config.Labels "io.redseal.release"}} {{.State.Health.Status}}' "$container"
fi
```

Compare the release label/image with the approved tested revision; a successful build or GitHub branch head alone is not deployment evidence. A blank/manual label may indicate a deployment predating the updater. Inspect logs privately for secrets before sharing output.

## Disable / troubleshoot

```bash
systemctl --user disable --now redseal-demo-update.timer
journalctl --user -u redseal-demo-update.service -n 100 --no-pager
```

If a candidate failed, review the log and correct the release. Only after resolving the failure and confirming the exact candidate is safe to retry, remove only the marker `~/.local/state/redseal-demo/failed-release` and start the service manually. If the demo has been stopped, start it manually before using the timer. Do not delete the data volume.

## Testing limits

The updater's shell and mocked deployment flows are checked locally. The MSI updater was reported to attempt deployment and restore v0.3. Docker hotfix runtime, current systemd state and actual MSI networking must still be verified. The current app release is approved for synthetic DEMO only.
