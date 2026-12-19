#!/usr/bin/env bash
# Deploys a Postiz image built by .github/workflows/newsmast-release.yml.
# Installed on the server as /home/ubuntu/postiz/deploy.sh, and the only command
# the GitHub deploy key may run. Its output is public (GitHub Actions logs), so
# application logs are written to a file instead.
set -Eeuo pipefail
trap '' HUP
umask 077
cd "${POSTIZ_DIR:-/home/ubuntu/postiz}"

image="${SSH_ORIGINAL_COMMAND:-${1:-}}"
pattern='^ghcr\.io/thenewsmastfoundation/postiz-app:v[0-9.]+-[0-9]+@sha256:[0-9a-f]{64}$'
[[ "$image" =~ $pattern ]] || { echo "Refused: not a Newsmast Postiz image" >&2; exit 1; }

exec 9> .deploy.lock
flock -n 9 || { echo "Another deploy is running" >&2; exit 1; }

previous=$(sed -n 's/^POSTIZ_IMAGE=//p' .env)
[ -n "$previous" ] || { echo "POSTIZ_IMAGE is missing in .env" >&2; exit 1; }

start() { # $1 image
  sed "s|^POSTIZ_IMAGE=.*|POSTIZ_IMAGE=$1|" .env > .env.new && mv .env.new .env
  docker compose up -d --no-deps postiz || return 1
  for _ in $(seq 60); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' postiz 2>/dev/null)" = healthy ] && return 0
    sleep "${POLL_SECONDS:-5}"
  done
  return 1
}

echo "Pulling $image"
docker pull -q "$image"
echo "Backing up"
./backup-to-s3.sh >> backup.log 2>&1 || { echo "Backup failed, nothing changed" >&2; exit 1; }

echo "Starting"
if start "$image"; then
  echo "Deployed $image"
  exit 0
fi

docker logs --tail 200 postiz > deploy-failed.log 2>&1 || true
echo "Not healthy, going back to $previous (see deploy-failed.log on the server)" >&2
if start "$previous"; then echo "Rolled back" >&2; else echo "ROLLBACK FAILED" >&2; fi
exit 1
