#!/usr/bin/env bash
set -Eeuo pipefail

cd /opt/services/react-bun-ssr
export DOCKER_CONFIG=/opt/services/react-bun-ssr/docker-config
exec 9>/run/lock/react-bun-ssr-deploy.lock
flock -n 9 || exit 0

repository=react-formation/react-bun-ssr
image="ghcr.io/$repository"
compose=(docker compose -f compose.yaml)
head_sha() {
  curl --fail --silent --show-error --max-time 20 \
    -H 'Accept: application/vnd.github+json' \
    "https://api.github.com/repos/$repository/commits/main" | jq -er '.sha | select(test("^[0-9a-f]{40}$"))'
}
running_image() {
  local id
  id=$("${compose[@]}" ps -q site)
  [[ -n "$id" ]] && docker inspect --format '{{.Config.Image}}' "$id"
}

if [[ ${1:-} == rollback ]]; then
  [[ -s previous-image ]] || { echo 'No previous image recorded' >&2; exit 1; }
  previous=$(cat previous-image)
  touch paused
  SITE_IMAGE="$previous" "${compose[@]}" up -d --wait --wait-timeout 90
  printf 'SITE_IMAGE=%s\n' "$previous" > .env.tmp
  mv .env.tmp .env
  echo "Rolled back to $previous; automatic updates paused"
  exit 0
fi
[[ $# == 0 ]] || { echo 'Usage: update-site.sh [rollback]' >&2; exit 2; }
[[ ! -e paused ]] || { echo 'Automatic updates paused'; exit 0; }

sha=$(head_sha)
current=$(running_image || true)
[[ "$current" != "$image:$sha" ]] || exit 0
target="$image:$sha"
# An absent image means CI has not yet published this commit. Leave the site alone.
docker pull "$target" || { echo "No published image for $sha" >&2; exit 1; }

candidate="react-bun-ssr-candidate-$$"
cleanup() { docker rm -f "$candidate" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker run -d --name "$candidate" --network none --user 1000:1000 --cap-drop ALL --pids-limit 256 --cpus 1 --memory 512m \
  --security-opt no-new-privileges:true "$target" >/dev/null
healthy=false
for _ in $(seq 1 30); do
  if docker exec "$candidate" bun -e "const r = await fetch('http://127.0.0.1:3000/docs'); if (!r.ok || !(await r.text()).includes('<html')) process.exit(1)" >/dev/null 2>&1; then
    healthy=true
    break
  fi
  sleep 2
done
[[ "$healthy" == true ]] || { echo 'Candidate failed its smoke test' >&2; exit 1; }
[[ $(head_sha) == "$sha" ]] || { echo 'Main advanced during validation; retrying on the next timer' >&2; exit 1; }

if ! SITE_IMAGE="$target" "${compose[@]}" up -d --wait --wait-timeout 90; then
  echo 'Deployment failed; restoring previous image' >&2
  if [[ -n "$current" ]]; then
    SITE_IMAGE="$current" "${compose[@]}" up -d --wait --wait-timeout 90 || echo 'Automatic restoration failed' >&2
  fi
  exit 1
fi
[[ -z "$current" ]] || printf '%s\n' "$current" > previous-image
printf 'SITE_IMAGE=%s\n' "$target" > .env.tmp
mv .env.tmp .env
printf '%s\n' "$target" > current-image
echo "Deployed $target"
