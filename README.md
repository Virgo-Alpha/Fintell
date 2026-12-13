# Fintell Blog Post Manager

## Description

Fintell is a full-stack blog post manager. Readers can browse and search published articles, while registered users can create, edit, publish, unpublish and delete their own posts. The React and TypeScript frontend communicates with a Django REST Framework API backed by PostgreSQL. The project follows the supplied Fintrellis technical assignment and its requirements for CRUD, validation, a responsive interface, automated tests and containerization.

The live application is available at <https://fintell-1zd3.onrender.com/>. It runs as a Render Docker web service with Neon PostgreSQL.

<img width="1842" height="928" alt="image" src="https://github.com/user-attachments/assets/8cf95ff8-5fca-485f-92a3-817eb5a34c01" />


## How to run the project

### Docker Compose

Prerequisites: Docker Engine and the Docker Compose plugin.

```sh
docker compose up --build
```

Open <http://localhost:8080>. Compose starts PostgreSQL, waits for its health check, runs Django migrations and demo seeding, and serves the frontend and API on the same origin. The database is persisted in a Compose volume. Stop the stack with `docker compose down`; `docker compose down -v` also deletes the database volume and its data.

### Run all tests

Prerequisites: Docker Compose, Node.js/npm and Playwright Chromium. From the repository root:

```sh
./runtests
```

The runner executes frontend unit tests with coverage, frontend browser workflows, Django tests against PostgreSQL, and desktop and mobile browser workflows against the real API. It creates a separately named Compose project and removes its containers and database volume when finished. It installs frontend dependencies if needed and installs Chromium into a temporary directory if no browser is already available. The configured frontend and backend coverage gates are both 80%; the command exits unsuccessfully if any suite or gate fails.

### Production image

To smoke-test the combined production image locally:

```sh
docker compose --profile production up --build production-web
```

Open <http://localhost:8081>. This profile uses the Compose PostgreSQL service, applies migrations, and seeds missing demo accounts and articles on startup. The local profile uses HTTP and disables secure cookies for local testing; it is not a production hosting configuration.

### Standalone frontend and adapter modes

Prerequisites: Node.js and npm. From a clean checkout, start the default mock frontend with:

```sh
cd frontend
npm i
npm run dev
```

Mock mode is the standalone frontend default and uses synthetic fixtures. To connect the standalone Vite server to Django, set `VITE_API_MODE=http` and, when Django is not at `http://localhost:8000`, set `DJANGO_URL` as documented by the Vite configuration. Docker Compose is the recommended real-PostgreSQL local workflow. Frontend commands for `build`, `typecheck`, `lint`, `test`, `test:coverage`, `test:e2e` and `api:types` are listed in [frontend/package.json](frontend/package.json). The authoritative API contract is [openapi.yaml](openapi.yaml).

### Render and Neon deployment

The live application is available at <https://fintell-1zd3.onrender.com/>. It runs as a Render Docker web service with Neon PostgreSQL. The image listens on Render's injected `PORT`, provides `/health/`, migrates over Neon's direct endpoint, and uses Neon's pooled endpoint for application traffic. Its database-backed health check and public article APIs have been verified. See the [deployment guide](_docs/render-deployment.md) for deployment configuration and verification details.

Render Free web services sleep after 15 minutes idle, may take about a minute to wake, have 512 MB RAM and ephemeral filesystems; Free Render Postgres expires after 30 days. Neon Free currently includes 100 CU-hours and 1 GB storage per project. Check the providers' current limits before deploying because these may change. A free-tier deployment is for a demo, not dependable production hosting.

## Design Choices

| Evaluation criteria | Design choice |
|---|---|
| Code structure & best practices | The frontend uses React, TypeScript and Vite, with pages, components, features, hooks and utilities organized under `frontend/src/`. UI code calls the shared services layer instead of making network requests directly. The Django backend separates `accounts`, `posts` and `core`, while `openapi.yaml` is the API agreement. <details><summary>How SOLID is applied</summary><p>The services interface separates UI concerns from data operations. Focused Django apps and modules keep account, post and shared API responsibilities distinct; serializers validate input and output, views coordinate requests and permissions, and models define persistent data constraints.</p></details> |
| Functionality | Users can register and sign in, browse paginated published articles, search and filter, view details, and manage their own drafts and published posts. Post operations cover create, read, update, publish/unpublish and delete; backend permissions enforce ownership. PostgreSQL stores accounts, posts and tags. <details><summary>Why PostgreSQL</summary><p>PostgreSQL provides relational constraints and transactions for account and post ownership, plus the full-text search used for article discovery. It is used in local Compose, backend tests and the production image so database-dependent behavior is tested against the intended database.</p></details> |
| User Experience & Security | The interface adapts to desktop and mobile layouts and provides discovery, authoring and account flows. Search, sorting, pagination, Markdown preview and inline validation support reading and editing. The API uses password hashing, session cookies, CSRF protection for unsafe requests, and ownership permissions; production settings enable secure cookies and HTTPS protections. Demo credentials are synthetic, and secrets are supplied through environment settings. |
| Error Handling & Security | Frontend forms and backend serializers validate input. API errors use a consistent code, message, optional field errors and request ID; authentication and authorization responses are handled explicitly. Structured backend logs include request IDs to help correlate requests with server-side failures. |
| Bonus Points | The project includes Docker Compose and a combined production image, session authentication, PostgreSQL full-text search, OpenAPI documentation, Django admin and automated browser tests. <details><summary>Why Django</summary><p>Django provides a mature ORM, migrations, session authentication, CSRF support, password hashing, permissions and an admin interface. Django REST Framework adds serializers and API views, covering the CRUD and authentication needs with established security-sensitive components.</p></details> |

## Additional features

- Session-based registration, login, logout, profile updates and password changes.
- Synthetic demo accounts and articles seeded into PostgreSQL on container startup.
- PostgreSQL full-text search, filtering, sorting and pagination.
- Frontend unit/component tests and Playwright browser tests; backend Django API tests against PostgreSQL.
- Frontend and backend coverage reports with configured 80% minimum thresholds.
- ESLint and Prettier for frontend code, plus Ruff and mypy for backend checks. TypeScript type checking and production frontend builds are available through the frontend package scripts.
- OpenAPI API documentation, Django admin, and a database-backed health endpoint.
- GitHub Actions checks on pull requests and main builds, including dependency audits, container vulnerability scans and traceable GHCR image publishing from successful main builds.

Evaluation evidence is distributed across the [frontend implementation](frontend/src), [Django apps and tests](backend), [automated test runner](runtests), [API contract](openapi.yaml), and the [architecture](_docs/architecture.md), [design system](_docs/design-system.md) and [security](_docs/SECURITY.md) notes.

## Further work

Given more time, I would add the following:

- **Reliable hosting and backups:** move beyond free-tier hosting and establish database backups and a tested restore process before relying on user content.
- **Monitoring and alerting:** add service and database health dashboards and alerts so outages, elevated errors and slow requests can be detected and investigated promptly.
- **Centralized logs and tracing:** retain structured logs and correlate requests across services so production failures can be diagnosed efficiently.

## Project documentation

- [Architecture and data flow](_docs/architecture.md)
- [Design system](_docs/design-system.md)
- [Security model](_docs/SECURITY.md)
- [Render and Neon deployment, live checks and free-tier limitations](_docs/render-deployment.md)
- [CI and image publishing](_docs/ci.md)
- [Implementation plan and task checklist](_docs/02-sequential-implementation-tasks.md) and [_docs/tasks.md](_docs/tasks.md)
- [OpenAPI contract](openapi.yaml)
