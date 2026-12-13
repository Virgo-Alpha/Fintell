# Fintell Blog Post Manager

## 1. Project Overview

Fintell is a full-stack blog post manager. Visitors can browse and search published articles; registered users can create, edit, publish, unpublish and delete their own posts. The React and TypeScript frontend uses a Django REST Framework API backed by PostgreSQL.

Fintell was built for the supplied full-stack blog manager assignment, including CRUD, responsive article views, input validation, API reliability, and containerization.

## 2. Live Demo and Screenshots

**Live demo:** <https://fintell-1zd3.onrender.com/> · **API contract:** [`openapi.yaml`](openapi.yaml)

The Render service runs the combined application image and connects to Neon PostgreSQL. Deployment setup and live verification are described in [`_docs/render-deployment.md`](_docs/render-deployment.md).

![Fintell application screenshot](https://github.com/user-attachments/assets/8cf95ff8-5fca-485f-92a3-817eb5a34c01)

## 3. Key Features

### Additional Features

Beyond the core article CRUD workflows, Fintell includes account, discovery and operational capabilities:

#### Functional capabilities

- Session registration, login, logout, profile updates and password changes.
- Published article browsing, detail views, search, tag filters, sorting and pagination.
- Author-owned draft/published post creation, editing, publishing/unpublishing and deletion.
- Markdown authoring and preview; synthetic demo accounts and posts for demonstrations and future database seeding.
- PostgreSQL full-text search across article titles and content.

#### Technical capabilities

- React/TypeScript/Vite frontend with mock and HTTP service adapters.
- Django REST Framework, PostgreSQL migrations, Django admin and database-backed health check.
- OpenAPI contract and generated frontend API types.
- Docker Compose development/test stack and a combined non-root production image.
- ESLint, Prettier, TypeScript checks, Ruff, mypy, automated API/browser tests and coverage reporting.

## 4. Technology Stack

| Layer | Technology | Role |
|---|---|---|
| Frontend | React, TypeScript, Vite, TanStack Query | Responsive single-page UI, typed components, server-state caching and mock/HTTP services. |
| Backend | Python, Django, Django REST Framework | Versioned REST API, account/session flows, validation, permissions and administration. |
| Database | PostgreSQL, Neon in the hosted deployment | Relational persistence, transactions and native full-text search. |
| API contract | OpenAPI | Shared endpoint and schema agreement; generated TypeScript types are checked in CI. |
| Testing and quality | Vitest, React Testing Library, Playwright, pytest, Schemathesis, ESLint, Prettier, Ruff, mypy | Unit, API, browser, contract and static checks. |
| Runtime and delivery | Docker, Docker Compose, Nginx, Gunicorn, Render, GitHub Actions, GHCR | Local stack, combined production image, hosting and validation/image publishing. |

## 5. System Architecture

```mermaid
flowchart LR
  subgraph Client[Browser]
    UI[React and TypeScript UI]
    Services[Frontend services boundary]
    Mock[Mock adapter and synthetic fixtures]
    HTTP[HTTP adapter]
    UI --> Services
    Services -->|mock mode| Mock
    Services -->|HTTP mode| HTTP
  end

  subgraph Runtime[Render production container]
    Nginx[Nginx same-origin entry point]
    SPA[Built React SPA]
    Django[Gunicorn and Django REST Framework]
    Nginx -->|/ and SPA routes| SPA
    Nginx -->|/api/v1 and /health| Django
  end

  DB[(Neon PostgreSQL)]
  Contract[Root OpenAPI contract]
  HTTP -->|HTTPS, JSON, session cookie and CSRF| Nginx
  Django -->|TLS, pooled app connection| DB
  Migrate[Startup migrations use direct DB endpoint] --> DB
  Contract -. defines API shapes .-> HTTP
  Contract -. validates API .-> Django
```

### Data flow

The UI calls the frontend services layer, which selects either the mock adapter or the HTTP adapter. The mock adapter reads the synthetic fixtures without a backend. The HTTP adapter sends same-origin JSON requests to `/api/v1/`; Nginx serves frontend routes and forwards API and health requests to Django. Django validates the request, checks session/CSRF and ownership permissions, then reads or writes PostgreSQL. Production startup runs migrations and idempotently seeds missing demo records before the web processes start. The API and generated frontend types follow the root OpenAPI contract.

## 6. How to Run

### 6.1 Docker Compose

Prerequisites: Docker Engine and the Docker Compose plugin.

```sh
docker compose up --build
```

Open <http://localhost:8080>. Compose starts PostgreSQL, applies migrations, loads synthetic demo data, and serves the app and API on one origin. Stop with `docker compose down`. `docker compose down -v` also deletes the database volume and its data.

### 6.2 Standalone Frontend and Mock Mode

Prerequisites: Node.js and npm.

```sh
cd frontend
npm i
npm run dev
```

Mock mode is the default, so no backend or database is required. The mock accounts and article fixtures are synthetic. To use the HTTP adapter, set `VITE_API_MODE=http`; for a Django server outside `http://localhost:8000`, set `DJANGO_URL` as described by the Vite configuration.

### 6.3 Running Tests

From the repository root, with Docker Compose, Node.js/npm and Playwright Chromium available:

```sh
./runtests
```

The runner checks frontend unit and browser flows, backend tests against PostgreSQL, and desktop/mobile browser workflows against the real API. It enforces the configured 80% coverage minimums and cleans up its isolated Compose project afterward.

<img width="1178" height="727" alt="image" src="https://github.com/user-attachments/assets/c07423cb-0ba3-4dff-90ed-8b91420d5598" />


### 6.4 Production Deployment

The live service is <https://fintell-1zd3.onrender.com/>. Render builds [`Dockerfile.production`](Dockerfile.production) from this repository; Neon provides PostgreSQL. The container reads Render's `PORT`, serves the frontend and API on one origin, runs migrations and idempotent demo seeding at startup, and exposes `/health/`. Follow the [Render and Neon deployment guide](_docs/render-deployment.md) for service configuration, required environment variables and verification.

For a local smoke test of the same combined production image against Compose PostgreSQL:

```sh
docker compose --profile production up --build production-web
```

Open <http://localhost:8081>. This runs the combined production image against local Compose PostgreSQL; it does not deploy or modify the hosted service.

## 7. Design Decisions and Trade-offs

Fintell favors a modular codebase and established security features while keeping the deployed service count small. These choices trade some flexibility and independent scaling for simpler development, testing and operations.

### Three architectural decisions

| Decision | Justification |
|---|---|
| **OpenAPI-first development** | Frontend and backend can be developed independently against a shared contract; generated types and CI compatibility checks catch drift. |
| **Interchangeable mock and HTTP adapters** | Frontend development and tests can run without backend dependencies, while the same service interface connects to the real API. |
| **Same-origin deployment** | Serving the SPA and API together simplifies session cookies, CSRF protection and cross-origin security configuration. |

### Trade-offs and alternatives

| Area | Selected approach and trade-off | Alternatives considered and why deferred |
|---|---|---|
| Frontend | React, TypeScript and Vite give a typed component UI and a fast development/build loop. Client rendering keeps deployment simple but offers less built-in SEO than server rendering. | Next.js SSR/SSG adds value if search indexing becomes a product requirement, but currently duplicates capabilities unnecessary for this app. Plain JavaScript gives up compile-time checks. |
| Frontend state | TanStack Query manages server data and cache invalidation; hooks/context manage client state. This requires clear boundaries but avoids a single global store for all state. | Redux Toolkit or Context-only would add centralization or require reimplementing server cache, request deduplication and mutation behavior. |
| Backend | Django REST Framework as a modular monolith provides ORM, migrations, sessions, CSRF, permissions, serializers and admin in one maintainable application. | FastAPI/SQLAlchemy or Flask would require assembling more components; microservices add distributed communication and operations without demonstrated scaling needs. |
| API design | REST with a versioned OpenAPI contract fits the CRUD domain and gives generated type checks. | GraphQL is flexible for complex client-specific querying but adds schema/resolver and authorization complexity here. |
| Database and search | PostgreSQL stores relational metadata and article text, provides transactions and native lexical full-text search, and avoids a second data store. | SQLite lacks the production search behavior; MongoDB is less aligned with relational ownership/tag data; Elasticsearch/Meilisearch/pgvector are deferred until scale or semantic search needs justify them. |
| Content format | Markdown is portable and readable, with raw HTML disabled during rendering. The trade-off is less editing flexibility than a rich-text editor. | Raw HTML increases sanitization risk; editor-specific rich-text JSON adds format and renderer coupling. |
| Authentication | Django server-side sessions in same-origin HttpOnly cookies, plus CSRF and owner permissions, simplify browser security and revocation. | JWT is useful for independently deployed API clients but brings token storage, rotation and revocation concerns; OAuth depends on external identity providers. |
| Hosting | Docker Compose supports local PostgreSQL; a combined Render image with Neon keeps the demo on one origin and database outside ephemeral app storage. This couples frontend/backend releases and does not provide high availability. | Separate hosts complicate cross-origin cookies; Kubernetes, serverless or self-managed VMs add operational cost beyond this demo's needs. |
| Performance | Server-side pagination/filtering and PostgreSQL search address current needs; caching and replicas are added only when measured workload requires them. | Redis, read replicas and a CDN introduce invalidation, consistency or configuration work before there is a measured bottleneck. |

## 8. Security

- Django password hashing and server-side session authentication; session cookies are HttpOnly and secure in production.
- CSRF tokens are required for unsafe session-authenticated requests; production trusted origins are explicit.
- Production disables debug, enables HTTPS redirect/security headers and constrains allowed hosts.
- Backend permissions enforce post ownership; public endpoints exclude drafts.
- Serializers validate input. Markdown rendering disables raw HTML. API errors are standardized; structured logs include request identifiers.
- PostgreSQL connections use TLS. Runtime uses Neon's pooled endpoint; migrations use its direct endpoint.
- Credentials and secret keys are configured in Render environment settings, not in the repository. Demo accounts are synthetic.
- CI audits dependencies and scans built images; only successful main builds receive GHCR publication permissions.

See the detailed [security notes](_docs/SECURITY.md). The hosted free-tier service is a demonstration environment, not a security or availability guarantee for sensitive production data.

## 9. Testing and Quality Assurance

The figures below are from the recorded full run of `./runtests` and successful GitHub Actions run [49125505955](https://github.com/Virgo-Alpha/Fintell/actions/runs/49125505955). The frontend and backend configured coverage minimums are 80%; the measured results below exceed those thresholds.

| Test suite / gate | Actual result |
|---|---|
| Frontend unit and component tests | **65/65 passed** |
| Mock frontend browser workflows | **14/14 passed** |
| Backend tests on PostgreSQL | **20/20 passed** |
| API integration tests | **6/6 passed:** 3 desktop and 3 mobile real-API workflows against the PostgreSQL-backed service. |
| Real API desktop browser tests | **3/3 passed** |
| Real API mobile browser tests | **3/3 passed** |
| OpenAPI contract and generated type validation | **Passed** in CI; generated types matched the contract. Schemathesis PostgreSQL write-operation checks also passed. |
| Frontend coverage | **89.61% statements, 80.41% branches, 90.17% functions, 90.63% lines** |
| Backend coverage | **91.00%** |
| Dependency vulnerability scanning | **Passed:** `pip-audit` reported no known pinned Python dependency vulnerabilities; `npm audit --audit-level=high` passed with no High/Critical findings. Exact lower-severity npm advisory counts were not retained in the run record. |
| Container vulnerability scanning | **Passed:** frontend, backend and production images had no fixable High/Critical findings under the configured Trivy policy. Unfixed or lower-severity finding totals were not retained in the successful run record. |
| CI workflow | [Successful validation, image scans and GHCR publication](https://github.com/Virgo-Alpha/Fintell/actions/runs/49125505955) |

Coverage reports and acceptance notes are summarized in [`_docs/acceptance.md`](_docs/acceptance.md). Coverage indicates exercised code, not proof of correctness; authorization, validation and failure cases also have explicit tests.

## 10. CI/CD

[![CI](https://github.com/Virgo-Alpha/Fintell/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Virgo-Alpha/Fintell/actions/workflows/ci.yml)

GitHub Actions runs on pull requests to `main` and pushes to `main`. The validation job installs locked dependencies and checks formatting, lint, types, frontend build, OpenAPI-generated types, dependency audits, backend formatting/types/migrations, `./runtests`, and Schemathesis write operations against PostgreSQL. A dependent job builds frontend, backend and combined production images and scans them with Trivy. The policy blocks fixable High/Critical findings; npm's gate blocks High/Critical advisories and `pip-audit` blocks known Python dependency vulnerabilities.

Only a successful push to `main` can publish the already-scanned images to GHCR, tagged with the commit SHA and `latest`. Render currently builds `Dockerfile.production` from the repository; GitHub Actions does not deploy the service. See [`_docs/ci.md`](_docs/ci.md) for permissions and scan policy.

## 11. Assignment Evaluation Criteria

The criteria below use the wording in the supplied assignment PDF. Evidence links show where each requirement is implemented or verified.

| Evaluation criterion | Evidence in Fintell |
|---|---|
| **Code structure & best practices** — Maintainability, readability, and adherence to best practices | React feature/service boundaries, typed frontend, and focused Django `accounts`, `posts` and `core` apps; checked by ESLint, Prettier, TypeScript, Ruff and mypy. See [architecture](_docs/architecture.md). |
| **Functionality** — All CRUD operations should work as expected | Post create/read/update/delete, draft and publish lifecycle, ownership rules, PostgreSQL persistence, search and filters; covered by backend and real-API browser tests. |
| **User Experience & Security** — Proper validation, error messages, and security measures | Responsive list/grid article discovery, account and authoring flows, session/CSRF controls, serializer validation and security headers; see [Security](#8-security) and [design system](_docs/design-system.md). |
| **Error Handling & Security** — Proper validation, error messages, and security measures | Frontend form validation, standardized API errors, structured request-correlated logs, authorization checks and security tests. |
| **Bonus Points** — Implement additional features (e.g. authentication, microservices, Docker) | Authentication, React Router, PostgreSQL full-text search, Docker/Compose, CI and hosted demonstration. The architecture intentionally remains a modular monolith rather than adding microservices without a scaling need. |

The assignment also requests frontend/backend source, documentation, and a README explaining startup, design choices and additional features. Those deliverables are linked in [Project Documentation](#14-project-documentation).

## 12. Known Limitations

- The free Render service can sleep when idle and has limited memory and ephemeral local storage; cold starts affect response time.
- Neon/Render free-tier quotas and provider policies can change. The deployment is for demonstration, not high availability.
- Password recovery and email verification are unavailable because email delivery is outside the current scope.
- Articles are text/Markdown only; media uploads are not supported.
- Search is PostgreSQL lexical full-text search, not semantic search or typo-tolerant retrieval.
- Production-grade centralized observability, alerting, automated backups, point-in-time recovery and disaster recovery are not implemented.
- The combined frontend/backend image releases together and has no independent horizontal scaling or automated rollback workflow.

Current hosting configuration and the owner-confirmed deployment checks are recorded in [`_docs/render-deployment.md`](_docs/render-deployment.md).

## 13. Further Work

This is a prioritized product and engineering roadmap. Priority reflects foundational risk reduction first, then measured scale and product expansion.

| Priority | Area | Proposed enhancements |
|---|---|---|
| **P1** | Reliability | Automated database backups, point-in-time recovery, disaster recovery exercises and availability SLOs. |
| **P1** | Security | Email verification, password recovery, MFA, automated DAST, security audit trails and stronger abuse prevention. |
| **P1** | Observability | OpenTelemetry instrumentation and Grafana LGTM (Loki, Grafana, Tempo, Mimir), with service dashboards and alerting. |
| **P2** | Quality assurance | Automated accessibility, performance and visual regression testing. |
| **P2** | Performance | Load testing, query profiling and CDN integration; introduce Redis caching or read replicas only when measured traffic justifies them. |
| **P2** | DevOps | Automated deployment, staging environments, rollback mechanisms and infrastructure as code with Terraform. |
| **P2** | Content management | S3-compatible media uploads, article version history, draft autosaving and scheduled publishing. |
| **P3** | Collaboration | Editorial approval workflows, additional user roles and collaborative authoring. |
| **P3** | Artificial intelligence | AI-assisted plagiarism detection, pgvector semantic search, article recommendations and content moderation, with human review for consequential decisions. |
| **P3** | Business features | Author analytics, subscriptions and monetization. |

## 14. Project Documentation

- [Architecture](_docs/architecture.md), [design system](_docs/design-system.md), and [security](_docs/SECURITY.md)
- [Render and Neon deployment](_docs/render-deployment.md), [CI details](_docs/ci.md), and [acceptance evidence](_docs/acceptance.md)
- [Implementation plan](_docs/02-sequential-implementation-tasks.md), [task checklist](_docs/tasks.md), and [submission details](_docs/submission.md)

The application deliberately uses a modular monolith and PostgreSQL-native search to minimize infrastructure complexity and operational costs. Dedicated search engines, distributed caching, asynchronous workers and microservices should be introduced only when measured workload or product requirements justify them, rather than through premature optimization.
