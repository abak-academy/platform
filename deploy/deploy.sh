#!/usr/bin/env bash
# Run on vm-app from ~/abak-app: ./deploy.sh <version tag or full commit SHA> (ops-runbooks/deploy.md).
set -euo pipefail
tag=${1:-}
[[ $tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ || $tag =~ ^[0-9a-f]{40}$ ]] || { echo "usage: ./deploy.sh <vX.Y.Z or 40-char SHA>" >&2; exit 2; }
file=app-production.yaml
reg=asia-southeast2-docker.pkg.dev/abak-academy-platform/app

docker compose -f "$file" config --quiet

prev=$(sed -n 's/^IMAGE_TAG=//p' .env)
echo "rollback value: ./deploy.sh ${prev:-unknown}"

# Pull before touching .env: a tag without images fails here and leaves the running stack as it is.
IMAGE_TAG=$tag docker compose -f "$file" pull --quiet api worker web

sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$tag/" .env
if ! docker compose -f "$file" up -d; then docker compose -f "$file" logs --tail 100 api worker web; exit 1; fi

sleep 10
bad=$(docker compose -f "$file" ps --format '{{.Name}} {{.State}}' | { grep -v ' running$' || true; })
[ -z "$bad" ] || { echo "not running after deploy:" >&2; echo "$bad" >&2; docker compose -f "$file" logs --tail 100 api worker web; exit 1; }

# Keeps the 3 newest images per repo (current + 2 previous); an image a container still uses cannot be removed, so it survives.
for repo in api worker web; do
  docker image ls "$reg/$repo" --format '{{.ID}} {{.Repository}}:{{.Tag}}' |
    awk '!($1 in rank) {rank[$1]=++n} rank[$1]>3 {print $2}' |
    xargs -r docker image rm 2>/dev/null || true
done
docker image prune -f >/dev/null

# A version tag can be moved; the digest is the record of what actually runs.
docker image inspect --format '{{index .RepoDigests 0}}' "$reg/api:$tag"
echo "deployed $tag (previous: ${prev:-unknown})"
