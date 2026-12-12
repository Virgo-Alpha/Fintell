# Fintell Blog Post Manager

Fintell is a React and TypeScript blog manager backed by Django REST Framework and PostgreSQL. The frontend keeps its mock adapter and synthetic demo accounts/posts for an offline demonstration; set VITE_API_MODE=http to use the real API.

## Run the full application

Prerequisites: Docker Engine and the Docker Compose plugin.

    docker compose up --build

Open http://localhost:8080. Compose starts PostgreSQL, waits for its health check, runs Django migrations, collects static files, and serves the React single-page app through Nginx. The API, admin, docs, and health check are routed through that same origin.

Stop with docker compose down. To reset the local database and remove its data, run docker compose down -v.

The Compose defaults are for local development only. To smoke-test only the single-image production layout locally, run `docker compose --profile production up --build production-web`; it serves on port 8081 and uses the local Compose PostgreSQL database. The production image requires PostgreSQL environment settings, runs migrations and imports any missing synthetic demo accounts/articles at startup. It uses the HTTP API adapter; the mock adapter is not used by either container image. The local production profile disables secure cookies because it runs over HTTP; actual production defaults them to secure and must use HTTPS. Before hosting, provide a strong `DJANGO_SECRET_KEY`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, production allowed hosts and CSRF trusted origins, and configure HTTPS/security settings. Set `POSTGRES_SSLMODE=require` if your managed PostgreSQL provider requires TLS. Copy `backend/.env.example` to a root `.env` file if you want to override local Compose defaults; never commit secrets.

## Run only the frontend

    cd frontend
    npm i
    npm run dev

The frontend runs in mock mode by default at http://localhost:5173. To connect Vite to a separately running Django server, set VITE_API_MODE=http and optionally DJANGO_URL=http://127.0.0.1:8000 in the frontend environment.

## Demo accounts and seed data

The synthetic account fixture contains `elena_vance`, `marcus_chen`, and `priya_nair`; each signs in with `DemoPass123!`. Click **Use** beside an account on the login page to fill the form. Local Compose restores the fixture state on each backend start. Production startup inserts missing demo users and articles without overwriting existing edits. Refresh the checked-in seed export with `cd frontend && npm run export:seed-data`.

## API and development checks

- Contract: openapi.yaml
- Interactive API docs: http://localhost:8080/api/docs/ when Compose is running
- Django health (includes a PostgreSQL query): http://localhost:8080/health/
- Django admin: http://localhost:8080/admin/
- Backend tests: docker compose run --rm backend pytest
- Frontend tests: cd frontend && npm test
- Frontend coverage: cd frontend && npm run test:coverage
- Mock browser tests: `cd frontend && npm run test:e2e`
- Real-stack desktop browser test (Compose must be running): `cd frontend && E2E_REAL_API=1 E2E_BASE_URL=http://localhost:8080 npm run test:e2e -- e2e/backend-integration.spec.ts --project=chromium-desktop`
- Real-stack mobile browser test (run separately): `cd frontend && E2E_REAL_API=1 E2E_BASE_URL=http://localhost:8080 npm run test:e2e -- e2e/backend-integration.spec.ts --project=chromium-mobile`
- Frontend formatting, lint, type check and build: `cd frontend && npm run format:check && npm run lint && npm run typecheck && npm run build`
- Backend formatting, lint, type and migration checks: `docker compose run --rm backend sh -c 'ruff format --check . && ruff check . && mypy . && python manage.py makemigrations --check --dry-run'`

The API uses session cookies and CSRF protection, and the HTTP adapter is selected at build time with VITE_API_MODE=http. Login failures use database-backed django-axes protection. DRF request throttles use process-local cache in this setup, so treat them as app-level rate limits rather than distributed or edge DDoS protection. The mock adapter remains the default for standalone frontend development.
