# Deploy Fintell to Render and Neon

This guide records the deployed service and provides its setup reference. Render builds `Dockerfile.production`; the image serves the React SPA and proxies API/admin requests to Django. PostgreSQL runs on Neon. No Docker Compose service is deployed. The live URL is <https://fintell-1zd3.onrender.com/>.

## Before you start

The free plans are suitable for a demo, not dependable production hosting. As checked on 13 December 2026, Render Free web services have 512 MB RAM and 750 service hours per workspace each month, spin down after 15 minutes without inbound traffic, take about a minute to wake, have an ephemeral filesystem, and may restart at any time. Free Render Postgres expires after 30 days, so do not use it for durable project data. Render says Free instances are intended for exploration and hobby projects. See [Render's Free plan limits](https://render.com/docs/free).

Neon's Free plan is $0 and currently includes 100 CU-hours and 1 GB storage per project, with compute scaling to zero after five minutes inactive. Usage beyond the included allowance can require a paid plan; check the account's current usage and plan in the Neon console. See [Neon pricing](https://neon.com/pricing) and [Neon connection pooling](https://neon.com/docs/connect/connection-pooling).

Render and Neon both provide HTTPS/TLS connectivity. This app sets PostgreSQL `sslmode=require`. Use Neon's pooled connection for web requests and its direct connection for startup migrations. Neon documents the pooled endpoint as the connection option for applications that benefit from connection pooling; Django migration operations use a direct endpoint here to avoid depending on pooled transaction semantics.

## 1. Create the Neon database

1. Create a Neon account and a project. Choose a region reasonably close to the Render service region.
2. Create/select the database and role, then open **Connect** in the Neon console.
3. Copy both connection endpoints: select the pooled endpoint for the app, and the direct endpoint for migrations. Keep both private.
4. From each connection string, record the database name, username, password, and hostname. The pooled host typically contains `-pooler`; the direct host does not. Do not include `postgresql://`, query parameters, or the port in the host value.
5. Keep the credentials in a password manager until you add them to Render. Do not put them in this repository.

## 2. Create the Render web service

1. In Render, choose **New → Web Service**, connect the GitHub repository, and select the branch you want to deploy.
2. Choose **Docker** as the runtime. Set the Dockerfile path to `./Dockerfile.production` and the Docker build context to `.`.
3. Choose the **Free** instance for a no-cost demo. Set the health check path to `/health/`. Render supplies `PORT`; the container configures Nginx to listen on it. Do not set a fixed port.
4. Create the service and wait for Render to assign its `https://<service-name>.onrender.com` URL. The first build can take several minutes.

Render's Docker web service guide documents building from a repository Dockerfile and configuring health checks: [Web Services](https://render.com/docs/web-services) and [Docker](https://render.com/docs/docker).

## 3. Set Render environment variables

In the Render service's **Environment** page, add these values. Use Render's secret/generate control for the secret key.

| Variable | Value |
|---|---|
| `DJANGO_SECRET_KEY` | A unique, randomly generated secret; never commit or reuse the development value. |
| `DJANGO_ALLOWED_HOSTS` | The Render hostname only, e.g. `fintell.onrender.com` (no scheme). |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | The full HTTPS origin, e.g. `https://fintell.onrender.com`. |
| `DJANGO_SECURE_SSL_REDIRECT` | `true` |
| `DJANGO_SECURE_COOKIES` | `true` |
| `DJANGO_HSTS_SECONDS` | `31536000` |
| `POSTGRES_DB` | Database name from Neon. |
| `POSTGRES_USER` | Role/user from Neon. |
| `POSTGRES_PASSWORD` | Neon role password. Mark secret. |
| `POSTGRES_HOST` | Pooled Neon hostname. |
| `POSTGRES_MIGRATION_HOST` | Direct Neon hostname (without `-pooler`). |
| `POSTGRES_PORT` | `5432` |
| `POSTGRES_SSLMODE` | `require` |
| `GUNICORN_WORKERS` | `1` (recommended for Render Free's 512 MB memory). |

Leave `DJANGO_DEBUG` unset or set it to `false`. `PORT` is supplied by Render. The startup script migrates using `POSTGRES_MIGRATION_HOST`, then runs static collection and the idempotent demo seed, before starting Gunicorn and Nginx. Subsequent starts seed only missing demo accounts/articles and preserve edits; the filesystem is not used for persistent application data.

## 4. Verify the deployment

1. In Render **Events** and **Logs**, confirm the image built, migrations completed, static files were collected, the demo seed ran, and both processes started. Fix any missing/invalid environment variable before proceeding.
2. Open `https://<service-name>.onrender.com/health/`; expect HTTP 200 and `{"status":"ok","database":"ok"}`. A 503 means the app cannot reach Neon or the database is unavailable.
3. Open the root URL and verify the SPA loads. Refresh a nested frontend route to check Nginx's SPA fallback.
4. Sign in using the synthetic demo account displayed by the frontend. Check session login/CSRF and create, edit, publish, search, filter and paginate articles. Do not use real credentials for demo accounts.
5. Restart/redeploy the service, then check that edited database content remains. The database is external to the ephemeral Render filesystem.
6. Review Render and Neon usage dashboards. Expect the first request after Render idles to take about a minute. Neon may also need to wake after five minutes idle. Monitor Neon CU-hours/storage and Render's monthly service hours, build minutes and bandwidth.

## Verified deployment status (13 December 2026)

- Public URL: <https://fintell-1zd3.onrender.com/>. Render builds the repository's `Dockerfile.production` from `main`; Neon is the PostgreSQL provider. The environment variable values and database credentials are intentionally not recorded here.
- `GET /` returned HTTP 200 and served the SPA. `GET /health/` returned HTTP 200 with `{"status":"ok","database":"ok"}`. The health route checks PostgreSQL connectivity.
- Public API pagination, full-text search and tag filtering returned database-backed results. Playwright against the live URL passed the demo-account shortcut and seeded demo sign-in/logout workflows. A live authenticated CRUD smoke test was also run during deployment QA; its temporary test content was deleted afterward.
- Render logs show migrations and static collection completed, then the synthetic demo seed ran. On the later deployment it reported three accounts and zero newly inserted posts, consistent with idempotent seeding against the existing database. This is log evidence rather than a direct database-console inspection.
- An earlier startup failed because the pooled hostname was configured without its full Neon domain. After correcting it, the app started. A separate Nginx temp-directory startup issue and Render health-probe Host handling issue were fixed in the production image/configuration. Current health checks succeed.
- Review of the supplied deployment logs confirms the account and article seed ran before application processes started. A deliberate manual service restart/redeploy persistence comparison was not performed as a separate QA step; the deployment uses Neon, so application records are stored outside Render's ephemeral filesystem.
- Free-tier cold-start duration was not independently timed. Render's current documentation says Free web services spin down after 15 minutes idle and may take about a minute to wake. Neon Free compute scales to zero after five minutes inactive. These limits can change; confirm the live provider dashboards before relying on the demo.

## Reproduce the deployment

Follow steps 1–3 above to configure Neon and a Render Docker service. For the active service, `DJANGO_ALLOWED_HOSTS` is `fintell-1zd3.onrender.com`; `DJANGO_CSRF_TRUSTED_ORIGINS` must include `https://fintell-1zd3.onrender.com`. Render's health check is `/health/`. Keep secret values in the provider's environment settings, not in this repository. The exact Neon project identifier is omitted from public docs.

## Smoke checks

```sh
curl -i https://fintell-1zd3.onrender.com/health/
curl -sS 'https://fintell-1zd3.onrender.com/api/v1/posts/?page=2'
curl -sS 'https://fintell-1zd3.onrender.com/api/v1/posts/?q=backend'
curl -sS 'https://fintell-1zd3.onrender.com/api/v1/posts/?tag=design'
```

The first response should be 200 and report both app and database status as `ok`. The remaining requests should return paginated post JSON. For interactive checks, use the synthetic demo account shortcut on the sign-in page. Do not put demo credentials in deployment settings or public documentation.

Use `docker compose up --build` as the local fallback. It runs the same Django/PostgreSQL application against local Compose PostgreSQL and loads synthetic demo data.
