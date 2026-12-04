# Production deployment

The documentation site runs as a dedicated Docker Compose project in `/opt/services/react-bun-ssr` on the existing OVH VPS. The Bun 1.3.14 multi-stage image runs as the `bun` user. Compose binds port 3000 inside the container to `127.0.0.1:3002` on the host, applies CPU and memory limits, rotates logs and checks `/docs`. The existing Cloudflare tunnel uses the host network and routes `react-bun-ssr.dev` and `www.react-bun-ssr.dev` to that local port. The application redirects `www` to the canonical HTTPS domain. The existing Access applications for n8n and finances are separate; the public site has no Access application.

HTML responses carry `Cache-Control: no-transform`: Cloudflare Rocket Loader otherwise rewrites the framework's scripts and prevents hydration. This applies only to this site's HTML, without changing zone-wide settings. Cloudflare may consequently serve that HTML without compression; fingerprinted static assets remain cacheable and Brotli-compressed at the edge.

Coolify was not installed: this single service already fits the existing Docker and tunnel setup, and another management plane and reverse proxy would increase operational and network complexity. The VPS is in Singapore; measure latency for European visitors rather than assuming it is in Europe.

## CI and automatic updates

`.github/workflows/ci.yml` runs typechecking, tests, documentation checks and build, including browser and consumer tests on main. After a successful main-branch CI run, `publish-vps-image.yml` builds, smoke-tests and publishes `ghcr.io/react-formation/react-bun-ssr:<full-commit-sha>`. The package must be public so the server can pull without a GitHub credential. A failed CI or image build publishes no image for that commit.

The systemd timer checks GitHub's current `main` SHA every five minutes. `update-site.sh` pulls only that exact SHA's image, starts a network-isolated candidate, checks its SSR response, and verifies that `main` has not advanced before replacing the running container. Compose waits for health; if replacement fails, the script restores the previous image. A temporary GitHub or registry outage leaves the existing container running. The timer needs outbound HTTPS only; it uses no SSH key, webhook, GitHub token or publicly exposed Docker socket. Normal GitHub and GHCR availability and GitHub API rate limits apply. The image tag is tied to a commit, and package write access must remain restricted to trusted maintainers and repository Actions.

The Compose file and root-owned updater are host configuration: changes to `compose.production.yaml`, `deploy/update-site.sh` or the systemd units require a deliberate manual installation on the VPS. The image updates automatically; host configuration does not.

## Configuration

No secret is required for the site or the pull-based deployment. `NODE_ENV=production` is set in the image. `RBSSR_SITE_URL` or `PUBLIC_SITE_URL` can override the canonical origin if explicitly needed; the default is `https://react-bun-ssr.dev`. `/opt/services/react-bun-ssr/.env` stores the selected `SITE_IMAGE`, not application secrets. Do not commit credentials or runtime secrets. If secrets are needed later, provision a root-readable environment file on the VPS and reference it explicitly from Compose.

## Operations

On the VPS:

```sh
cd /opt/services/react-bun-ssr
sudo docker compose ps
sudo docker compose logs --tail=100 site
sudo journalctl -u react-bun-ssr-update.service -n 100 --no-pager
sudo systemctl status react-bun-ssr-update.timer
sudo systemctl start react-bun-ssr-update.service
```

The last command checks the current main SHA and deploys its image only if published and healthy. For a manual rollback:

```sh
sudo /opt/services/react-bun-ssr/update-site.sh rollback
```

This restores `previous-image` and creates `paused` so the timer does not immediately undo the rollback. Inspect the result with `docker compose ps` and a request to `/docs`. Once the cause is fixed, remove `/opt/services/react-bun-ssr/paused` as root and start the update service to resume. The previous image must still exist locally or remain pullable; do not prune it until it is no longer needed.

For host configuration changes, install the reviewed Compose file as `/opt/services/react-bun-ssr/compose.yaml`, the executable updater as `/opt/services/react-bun-ssr/update-site.sh`, and the two unit files under `/etc/systemd/system`; run `systemctl daemon-reload` and enable the timer. Do not modify the n8n Compose project. Check `docker compose config` before applying changes.

For an outage, check container health and logs, local `curl http://127.0.0.1:3002/docs`, then the tunnel status and Cloudflare DNS/Access for the exact hostname. The apex and `www` CNAMEs should point to the existing tunnel; do not remove other tunnel routes or Access applications. The pre-migration apex DNS records and tunnel configuration are backed up locally under `~/.config/react-bun-ssr-migration/`. Restoring those DNS records can return traffic to Fly.io while its deployment still exists; Cloudflare propagation is not instantaneous. Restore the service on a replacement host by installing Docker/Compose, these host files, a known-good image and the existing tunnel route; no application database or persistent volume is required. Back up the host configuration and image references as part of the existing VPS backup policy.
