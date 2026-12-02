#!/bin/sh
# Back up everything the app keeps (the "wedding-data" Docker volume: the database with the campaigns,
# invitations and replies, plus the uploaded photos) to a dated .tar.gz, keeping the last 30. A copy
# of .env is kept beside the archives: it holds TOKEN_SECRET, without which the guests' links cannot
# be reproduced. Run it nightly from cron, e.g.:
#   25 3 * * * ~/the_oath/deploy/backup.sh >> ~/backups/the_oath-backup.log 2>&1
# A backup on the same disk won't survive losing the server. To send each one somewhere else as well,
# put an executable script at <backup folder>/after-backup.sh: it is run with the new archive's path
# and the path of the .env copy, e.g.   rclone copy "$1" remote:the_oath && rclone copy "$2" remote:the_oath
# If that script fails, the local backup is kept and the failure is written to the log.
#
# The database is in use while the app runs, and part of it lives in wedding.db-wal, so copying
# wedding.db as a file could give a broken or stale copy. Instead the app's own backup command writes
# a complete, checked snapshot, which goes into the archive as backups/nightly/wedding-<time>.db.
# To restore, see "Data and backups" in the README.
set -eu
DEST="${1:-$HOME/backups}"
KEEP="${KEEP:-30}"
CONTAINER="${CONTAINER:-wedding}"
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$DEST"
FILE="$DEST/the_oath-$(date -u +%Y-%m-%d-%H%M).tar.gz"

if [ "$(docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null)" = "true" ]; then
  docker exec "$CONTAINER" rm -rf /data/backups/nightly
  # fails, and stops this script, if the snapshot does not pass its integrity check
  docker exec "$CONTAINER" node .output/server/backup.mjs /data/backups/nightly
  docker run --rm --volumes-from "$CONTAINER" -v "$DEST:/backup" alpine \
    tar czf "/backup/$(basename "$FILE")" -C /data backups/nightly photos
  docker exec "$CONTAINER" rm -rf /data/backups/nightly
else
  # the app is stopped: nothing is writing, so the files as they are (wedding.db with its -wal, if any) are complete
  docker run --rm --volumes-from "$CONTAINER" -v "$DEST:/backup" alpine \
    tar czf "/backup/$(basename "$FILE")" -C /data --exclude backups .
fi
if [ -f "$APP_DIR/.env" ]; then
  cp "$APP_DIR/.env" "$DEST/the_oath.env"
  chmod 600 "$DEST/the_oath.env"
fi
echo "$(date -u +%FT%TZ) saved $FILE ($(du -h "$FILE" | cut -f1))"
# drop the oldest, keeping the newest $KEEP
ls -1t "$DEST"/the_oath-*.tar.gz | tail -n +"$((KEEP + 1))" | xargs -r rm --
# send a copy elsewhere, if the server's owner has set that up
if [ -x "$DEST/after-backup.sh" ]; then
  if "$DEST/after-backup.sh" "$FILE" "$DEST/the_oath.env"; then echo "$(date -u +%FT%TZ) copied off the server"
  else echo "$(date -u +%FT%TZ) COPY OFF THE SERVER FAILED (the local backup is fine)"; fi
fi
