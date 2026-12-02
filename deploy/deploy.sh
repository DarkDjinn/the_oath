#!/bin/sh
# Update the running site to the latest code, safely, in one go:
#   1. back up the data (stops here if the backup fails)
#   2. pull the code (fast-forward only: stops if the server's copy was edited by hand)
#   3. rebuild and restart the container
#   4. wait until it reports healthy, and check the data is intact
#   5. clear out old build leftovers, so the disk does not fill up
# Run it on the server, from anywhere:   ~/the_oath/deploy/deploy.sh
#
# It never touches the data volume. If a step fails it stops and says which; the container that was
# running keeps running until step 3, and the backup from step 1 is in ~/backups.
set -eu

# Everything is inside a function called on the last line: the pull below may replace this very file,
# and the shell must have read all of it before that happens.
main() {
  CONTAINER="${CONTAINER:-wedding}"
  APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
  BACKUPS="${BACKUPS:-$HOME/backups}"
  cd "$APP_DIR"

  step "1/5 Backing up"
  mkdir -p "$BACKUPS"
  # not piped through tee: a pipe would hide a failed backup from `set -e`
  "$APP_DIR/deploy/backup.sh" "$BACKUPS" >> "$BACKUPS/the_oath-backup.log" 2>&1 || {
    echo "The backup failed, so nothing was changed. See $BACKUPS/the_oath-backup.log" >&2
    exit 1
  }
  tail -n 1 "$BACKUPS/the_oath-backup.log"

  step "2/5 Getting the latest code"
  before="$(git rev-parse --short HEAD)"
  git pull -q --ff-only
  after="$(git rev-parse --short HEAD)"
  if [ "$before" = "$after" ]; then echo "Already at $after; rebuilding anyway."; else echo "$before -> $after"; fi

  step "3/5 Rebuilding and restarting"
  old_image="$(docker inspect -f '{{.Image}}' "$CONTAINER" 2>/dev/null || true)"
  docker compose up -d --build --quiet-pull

  step "4/5 Waiting for the site"
  n=0
  until [ "$(docker inspect -f '{{.State.Health.Status}}' "$CONTAINER" 2>/dev/null)" = "healthy" ]; do
    n=$((n + 1))
    if [ "$n" -gt 60 ]; then
      echo "The site did not become healthy within 2 minutes. Last log lines:" >&2
      docker compose logs --tail 40 "$CONTAINER" >&2
      echo "To go back: git reset --hard $before && docker compose up -d --build" >&2
      exit 1
    fi
    sleep 2
  done
  echo "Healthy."
  docker exec -i "$CONTAINER" node - < "$APP_DIR/deploy/check.cjs"

  step "5/5 Clearing old build leftovers"
  # Only this site's previous image and week-old build cache. Never volumes (the data lives in one),
  # and never other projects' images on this server.
  new_image="$(docker inspect -f '{{.Image}}' "$CONTAINER")"
  if [ -n "$old_image" ] && [ "$old_image" != "$new_image" ]; then docker rmi "$old_image" > /dev/null 2>&1 || true; fi
  docker builder prune -f --filter "until=168h" > /dev/null 2>&1 || true
  df -h "$APP_DIR" | awk 'NR == 2 { print "Disk: " $5 " used, " $4 " free" }'

  echo
  echo "Done: the site is running $after."
}

step() { echo; echo "== $1"; }

main "$@"
