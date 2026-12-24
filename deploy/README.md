# Production deployment

Since 5 December 2026, the documentation site runs in Coolify on OVH Gravelines, France. Coolify builds the repository Dockerfile at the exact commit that passed CI. The [Dockerfile](../Dockerfile) pins Bun for both stages and runs the server as the `bun` user. Container port 3000 binds to host `127.0.0.1:3003`; a Cloudflare Tunnel serves the existing public hostnames. `www` redirects to the canonical HTTPS origin.

## Automatic deployment

After successful CI for a push to `main`, `publish-vps-image.yml` verifies that the tested SHA is still `main`, pins that full SHA in Coolify and requests deployment. The job waits for deployment success and a healthy running application. Its historical filename is retained; its workflow name is **Deploy site with Coolify**.

Coolify builds from source and needs no GHCR pull token. The organization's package visibility and security policy were preserved. Repository configuration consists of variables `COOLIFY_URL`, `COOLIFY_APP_UUID`, and secret `COOLIFY_TOKEN`. The API token is limited to this application and expires annually. Changing the Coolify owner password invalidates existing API tokens; reissue deployment credentials when doing so.

Deployments are serialized. Failed CI, a superseded commit, or an unsuccessful build does not replace the healthy production application. Review build/runtime logs and deployment history in https://coolify.react-bun-ssr.dev, application **React Bun SSR Docs GitHub**.

The Singapore polling timer is disabled. `compose.production.yaml`, `update-site.sh` and its systemd units are legacy files; do not install them on the Coolify host. The Fly workflow is manual-only and retained as a fallback.

## Runtime configuration and health

The site has no application secret. `NODE_ENV=production` is set in the image. `RBSSR_SITE_URL` or `PUBLIC_SITE_URL` can override the canonical origin if required; the default is `https://react-bun-ssr.dev`.

Coolify manages a read-only file at `/opt/healthcheck.ts`, with this probe:

```ts
const response = await fetch("http://127.0.0.1:3000/docs");
process.exit(response.ok && (await response.text()).includes("<html") ? 0 : 1);
```

The health command is `bun /opt/healthcheck.ts`. It uses the installed runtime. HTTP health checks requiring curl or wget fail because the image contains neither tool.

HTML responses retain `Cache-Control: no-transform` so Cloudflare does not rewrite hydration scripts. Fingerprinted static assets remain cacheable. Other applications' Cloudflare Access policies remain separate.

## Operations and recovery

```sh
sudo docker ps --format '{{.Names}} {{.Status}} {{.Ports}}'
curl -fsS http://127.0.0.1:3003/docs
sudo systemctl status backup-gravelines.timer
sudo journalctl -u backup-gravelines.service -n 50 --no-pager
```

For application rollback, select a known-good full Git commit in Coolify, redeploy it, and verify `/docs` and container health. The site has no database or persistent application volume. Keep the previous image until its replacement is healthy.

Host recovery also requires Coolify's PostgreSQL dump and its `APP_KEY` from `/data/coolify/source/.env`, SSH configuration and tunnel environment variables. The daily encrypted offsite backup includes these alongside the shared host's application data. Operator SSH keys and API tokens must never be committed or printed in logs.

Changing DNS back to an old host is an infrastructure rollback, not a site deployment. Coordinate it with the other applications: their writable databases must not run independently on both hosts.
