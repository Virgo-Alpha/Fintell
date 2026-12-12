# Sequential implementation checklist — From generated UI to deployed Blog Post Manager

## Objective

Complete the imported React application using Django REST Framework, PostgreSQL, secure session authentication, native full-text search, tests, Docker, GitHub Actions and Render + Neon. The Fintell assignment mandates REST CRUD, validation, logging, maintainability, database persistence, API unit tests, React forms and responsive list/grid display, GitHub submission and README; routing, authentication and Docker provide bonus value. The frontend generator brief is the companion input. Work in the order below; each task has a completion gate. Do not implement deferred features.

## 1. Verify the imported frontend
- Install and run the current `frontend/` app in mock mode with `cd frontend && npm i && npm run dev`. Audit the actual UI, tests, build and responsive layout against `01-frontend-generator.md`.
- Resolve missing features and dead controls, remove platform-specific dependencies, and confirm the services boundary. Preserve mock mode and its synthetic data.
- Gate: working mock UI, reproducible install and documented gaps resolved or tracked.

## 2. Establish repository structure and contract
- Move generated frontend under `frontend/` if useful; update paths/scripts. Use root `README.md`, `AGENTS.md`, `openapi.yaml`, `_docs/` and `backend/`, plus Docker/CI files at appropriate locations.
- Under `_docs/` maintain `architecture.md`, `design-system.md`, `SECURITY.md`, `plan.md`, `tasks.md`, `process.md` (brief existing development/run instructions only; no prescribed branching or team process).
- Review OpenAPI endpoint methods, schemas, status codes, CSRF/session behavior, pagination, ownership and validation against UI requirements. Resolve generator discrepancies before writing backend. Keep root contract authoritative; generated backend schema is checked for compatibility. Regenerate frontend types.
- Gate: validated OpenAPI contract and agreed HTTP adapter interface, Prism starts with contract examples.

## 3. Bootstrap Django and PostgreSQL development environment
- Replace or adapt the imported Express/Drizzle scaffolding to create a supported Django/DRF project with pinned dependencies, `drf-spectacular`, psycopg, pytest-django, Ruff, mypy/django-stubs. Create modular apps `accounts`, `posts`, `core`; separate settings/configuration by environment and business/query logic where appropriate.
- Start local PostgreSQL (temporary Compose service or local instance); configure env vars and `.env.example`. Use PostgreSQL for tests involving search; do not substitute SQLite. Configure UTC, secret key, allowed hosts, database connection, debug off in production.
- Gate: Django starts, connects to PostgreSQL and health endpoint responds; no secrets tracked.

## 4. Implement data models and migrations
- Create custom User before first application migration; username, unique private email, display name, bio, Django password hash. Post: author FK, unique stable slug, title, Markdown `TextField`, derived plain searchable content, excerpt, reading time, draft/published status, created/updated/published timestamps, search vector. Tag: normalized unique name/slug; Post–Tag many-to-many.
- Define constraints, lengths, indexes on status/publication date and author/status; define deletion behavior and stable ordering. Generate unique slugs robustly under concurrency, reserve `mine`, use transactions for multi-table writes. Avoid duplicating full article into a separate database.
- Add migrations and a synthetic seed management command. Run it on local Compose and production startup to provide the demo accounts/posts; local startup restores the fixture baseline while production only inserts missing records. Test fresh migrations and integrity constraints.
- Gate: models migrate on clean PostgreSQL, fixtures created and constraints enforced.

## 5. Implement accounts and session authentication
- Implement CSRF bootstrap, registration, login, logout, current-user GET/PATCH, password change and public author profile. Use Django password validators/hashers, session rotation on login, safe session handling after password change, generic authentication errors and private email fields.
- Explicitly enforce CSRF on login/register and all unsafe cookie-based endpoints (DRF session authentication alone does not protect anonymous login). Set HttpOnly session cookie, Secure in production, appropriate SameSite and HTTPS origin settings. No JWT or token storage in localStorage.
- Validate uniqueness and input fields. Public profile lists only public data. No email sending, password reset, email verification, social login or MFA.
- Gate: account flows pass API tests, session cookies/CSRF work and private fields are not leaked.

## 6. Implement article CRUD and publishing lifecycle
- DRF serializers, viewsets/routers, service functions where needed. Implement agreed routes for public list/detail, owner list, create draft, update, delete, publish/unpublish and tags.
- Server assigns author, slug, timestamps and derived fields; reject or ignore read-only fields consistently per contract. Validate title, Markdown size, tags and publishability. Disable raw HTML rendering; derive plain text from parsed Markdown. Normalize tags and prevent duplicates. Atomic post/tag updates and publication transitions.
- Scope querysets to published posts plus own drafts only where appropriate; apply object permissions to unsafe methods and private reads. Public listing/search must never include drafts, even for signed-in authors. Other users cannot change ownership or access private drafts; use 404 or 403 consistently as specified.
- Gate: complete CRUD and publish/unpublish with database persistence; authorization tests cover every operation.

## 7. Implement full-text search, filters and pagination
- Use PostgreSQL SearchVector/SearchQuery/SearchRank and GIN index on stored vector. Weight title higher than article body; choose and document language config (English default). Derive plain text from Markdown so formatting syntax does not pollute search. Update search vector in the same transaction as writes; ensure bulk/admin update paths cannot silently stale the index (use database trigger or a documented enforced write path plus reindex command).
- Implement tag/author filters, relevance/newest/oldest ordering and deterministic tie-breaker, numbered pagination (12/page). Default newest or relevance when q supplied. Bound search input and query parameters. Use SearchHeadline or equivalent safe snippet construction; return plain-text segments/ranges, never unsanitized HTML.
- Exclude drafts from public search, snippets, tag discovery and public author counts. Add tests for full-content matches beyond excerpt, updates, deletion, ranking and visibility.
- Gate: search uses indexed vector, returns relevant paginated results and correctly reflects changes.

## 8. Standardize API responses and documentation
- Implement versioned `/api/v1/` routing, centralized exception handler, standardized errors and pagination, accurate HTTP status codes including throttling. Match frontend contract, field names and read/write schemas. Configure Swagger UI and generated OpenAPI schema via drf-spectacular.
- Document authentication/CSRF requirements and examples; compare generated schema against root contract with validation and compatibility checks. Include health endpoint and API docs in deployment routing.
- Gate: contract valid, no unexplained breaking differences, frontend generated types current.

## 9. Harden security, logging and performance
- Enforce production HTTPS, HSTS (only after HTTPS works), CSP compatible with React/Swagger, clickjacking protection, safe referrer and content-type headers; validate host and trusted proxy configuration. Disable debug; keep same-origin requests and avoid permissive CORS.
- Add login brute-force protection (e.g. django-axes with database-backed state) and API throttling. Document DRF throttling limitations and single-instance cache behavior; do not claim DDoS protection. Bound request sizes and pagination, redact credentials and personal data. Check CSRF, IDOR, XSS, SQL injection and open redirect risks.
- Structured JSON logging to stdout with correlation IDs, request duration/status, centralized exceptions and secret redaction. Do not log raw passwords, cookies, authorization headers or full request bodies. Defer LGTM and OpenTelemetry.
- Optimize list serializers/querysets with select_related/prefetch_related and defer full article bodies; add query count tests. Use public-only conditional HTTP caching (ETag/Last-Modified or short TTL with revalidation); private/session-dependent responses use private/no-store. Never cache draft or owner-only data publicly; ensure content edits/unpublishing/deletion cannot leave stale private content accessible through caching. Prefer revalidation and no shared cache for mixed-visibility detail endpoints.
- Gate: security tests pass, logs are structured/redacted, query counts bounded and caching visibility correct.

## 10. Connect real frontend to backend
- Configure Vite dev proxy for `/api/` to Django; use relative URLs in production. Select HTTP adapter; no UI rewrites except genuine contract fixes. Obtain CSRF cookie before unsafe requests; refresh token after login rotation; include credentials. Handle both 401/403 per API semantics without confusing permission denial with session expiration.
- Verify all account, article, search, pagination and profile workflows using real PostgreSQL. Check query invalidation after edits and session switches; ensure draft data is cleared on logout. Keep mock adapter isolated from production build/runtime.
- Gate: all frontend flows work against real backend, no mock data in production HTTP mode.

## 11. Complete automated testing and quality gates
- Backend pytest unit tests for models/services/validation; integration tests for real API and PostgreSQL; CSRF tests using enforced CSRF client; authorization matrix (anonymous, owner, other user, draft/published); search, rate limit, password change, logging and query count tests.
- Frontend Vitest/RTL/MSW tests, mock-service tests and Playwright browser tests. Add Playwright real-stack E2E: register/login, create draft, preview/publish, discover through search, edit/unpublish/delete, logout and cross-user denial. Include validation/error and mobile scenarios. Run OpenAPI contract tests with Schemathesis against isolated test database; configure auth/CSRF hooks and safe test data for write operations.
- Enforce 80% minimum coverage separately for backend and frontend (frontend line/statement/function/branch thresholds; backend line/branch measurement and documented threshold). Ruff, mypy/django-stubs, ESLint, Prettier, TypeScript strict checking; pre-commit config. No fabricated coverage or tests skipped without explanation.
- Gate: reproducible passing test commands and coverage reports; assignment's mandatory API unit tests present.

## 12. Containerize local and production application
- Local Compose: React build/static frontend service, Nginx reverse proxy (may serve built frontend directly), Django/Gunicorn, PostgreSQL. Multi-stage images, non-root runtime users, health checks, persistent DB volume, sensible startup dependencies and env configuration. Keep database/backend internal; expose only proxy port by default. Nginx serves SPA fallback and proxies `/api/`, docs/admin/static as needed.
- Automate migrations once per startup (dedicated migration service or safe single-instance entrypoint), handle database readiness, collectstatic and graceful shutdown. Provide local-safe defaults or clear one-time `.env` setup; after setup, single startup command `docker compose up --build`. Document stop/reset commands and destructive volume removal warning.
- Render deployment needs a single web service image: build React into a production image with Nginx and Gunicorn under a suitable process supervisor, with Nginx listening on Render's `PORT`, Gunicorn bound internally, and external Neon DB. Ensure signal handling, process health and migration behavior; do not assume Render runs Docker Compose. Use HTTP adapter in production, serve SPA/API same origin. No persistent local data in Render container.
- Gate: fresh local Compose startup and full-stack E2E pass; combined production image tested locally against PostgreSQL.

## 13. Configure GitHub Actions CI and image publishing
- Workflows for pull requests and pushes to main: dependency install from locks, lint/format/type checks, backend tests with PostgreSQL service, frontend unit/component tests, coverage, OpenAPI validation/compatibility, real-stack Playwright and Schemathesis tests.
- Build all relevant Docker images, run Trivy image scanning, `pip-audit` and `npm audit`; define documented failure policy (e.g. fail high/critical actionable findings; time-limited justified exceptions only). Pin action versions, use least-privilege permissions and avoid secrets in PR jobs. Upload coverage/test reports on failure as useful.
- Publish validated images to GHCR only from successful main builds with immutable commit tags; optionally latest tag. Keep deployment manual. Ensure Render can access selected image without exposing repository secrets; if registry access is unsuitable, deploy from repository Dockerfile at the same validated commit.
- Gate: green CI on GitHub, images published with traceable tags and scanning results.

## 14. Deploy manually to Render + Neon
- Before provisioning, verify current free-tier availability/limits, Docker support, registry access and account requirements; pricing and platform restrictions can change. Create Neon PostgreSQL database, configure TLS connection and appropriate pooling/connection settings; use direct connection for migrations if needed. Keep credentials in Render environment variables.
- Create Render Docker web service from validated image or repository Dockerfile. Configure `PORT`, secret key, PostgreSQL connection settings, allowed hosts, CSRF trusted origins, production debug/security settings and health check path. Run migrations and demo seeding on startup; verify static assets and SPA routing. Configure public HTTPS URL.
- Test browser login/CSRF and CRUD/search/pagination against deployed service, confirm database survives restart/redeploy, check cold-start behavior, logs and health. Seed demo data only intentionally; avoid sharing privileged admin credentials. No SMTP/email setup.
- Gate: working public demo URL or explicitly documented hosting blocker with local Docker fallback. Free-tier limits, sleep/cold starts and database quotas documented. This checklist does not claim deployment has already occurred.

## 15. Final documentation and evaluation
- Root README: project objective, demo URL, screenshots if useful, prerequisites, single-command startup and env setup, mock vs real frontend instructions, API docs, database migrations/seed, test/lint/coverage commands, architecture decisions, security, deployment, known limitations and future roadmap. Document actual verified results, not expected results.
- Root AGENTS.md: project structure, commands, contract-first rules and coding/testing constraints. Root openapi.yaml: final validated contract. `_docs/architecture.md`, `design-system.md`, `SECURITY.md`, `plan.md`, `tasks.md`, `process.md` kept consistent; no additional workflow/team design required.
- Map assignment evaluation to evidence:
  - Code structure/best practices: modular React/services and Django apps, lint/type checks, design notes.
  - Functionality: CRUD, draft/publish, PostgreSQL persistence, test evidence.
  - UX: responsive list/grid, editor, forms, accessible feedback, routing, search.
  - Error handling/security: validation, standardized errors, logs, session/CSRF, ownership, rate limiting, headers and scans.
  - Bonus: authentication, React Router, Docker, CI, full-text search and deployed demo.
- Gate: documentation commands verified from a clean clone; README links to actual files and CI evidence.

## 16. Final acceptance and submission
- Run clean checkout startup, all test/quality gates and smoke tests against local and deployed application. Inspect git history/repository for secrets and accidental artifacts. Confirm repository access for evaluator and all required deliverables. Share GitHub link via email as instructed by assignment (manual submission; app itself sends no emails).
- Verify no deferred feature sneaked into scope. Record unresolved limitations candidly.

## Deferred roadmap (document only)

LGTM (Loki, Grafana, Tempo, Mimir) and OpenTelemetry; AI plagiarism detection, semantic search and recommendations; media uploads; article revision history, autosave and scheduled publication; email delivery, password reset, verification, MFA/social login; Redis and read replicas; editorial approval, possible microservices migration and monetization. Do not implement any of these now.

## Decisions introduced for implementation clarity

Endpoint names, slug stability, validation limits, exact routes, mock persistence mechanics, error envelope, test threshold details and combined Render image mechanics are proposed engineering defaults, not explicit assignment mandates. Reconcile these with the generated frontend before backend work. Hosting plans and dependency versions are not live-verified in this document; verify at implementation/deployment time. Prioritize mandatory CRUD, API unit tests and reliable startup if the assignment deadline constrains optional hardening or testing; disclose any omitted agreed feature rather than silently dropping it.
