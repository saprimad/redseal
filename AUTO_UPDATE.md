# Automatic DEMO updates on the MSI server

The updater monitors `origin/demo`, not `dev` or `main`. Only promote a reviewed release to demo after tests pass. It checks every five minutes without changing the checked-out development branch. It builds an immutable commit-tagged image in a temporary Git worktree; failed builds leave the running container untouched. On failed startup/health check it attempts image rollback. Failed commits will not be retried until a new release is promoted or the operator explicitly clears the failed-release marker.

The process operates only on the existing `redseal-demo` Compose project and retains its named volume; it does not change other containers, use global prune, expose public access or send invitations. It skips a deliberately stopped demo. Automatic image rollback cannot undo incompatible database migrations, so this is a synthetic-data-only deployment; do not use for participant data or production. Old images are retained and may need manual, scoped cleanup. The HTTP health check is not a full application UAT.

## Install once on MSI

From the existing private SSH session:

```bash
cd ~/redseal
git pull --ff-only origin dev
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

## Disable / troubleshoot

```bash
systemctl --user disable --now redseal-demo-update.timer
journalctl --user -u redseal-demo-update.service -n 100 --no-pager
```

If a candidate failed, review the log and correct the release. For an explicit retry of the same commit, remove only the marker `~/.local/state/redseal-demo/failed-release` and start the service manually. If the demo has been stopped, start it manually before using the timer. Do not delete the data volume.

## Testing limits

The updater's shell and mocked deployment flows are checked locally. Docker, systemd and actual MSI networking must still be verified on the target server. The current app release is approved for synthetic DEMO only.
