# Fintell Blog Post Manager

## Description

Fintell is a full-stack blog post manager. Readers can browse and search published articles, while registered users can create, edit, publish, unpublish and delete their own posts. The React and TypeScript frontend communicates with a Django REST Framework API backed by PostgreSQL. The project follows the supplied Fintrellis technical assignment and its requirements for CRUD, validation, a responsive interface, automated tests and containerization.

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

The runner executes frontend unit tests with coverage, frontend browser workflows, Django tests against PostgreSQL, and desktop and mobile browser workflows against the real API. It creates a separately named Compose project and removes its containers and database volume when finished. It installs frontend dependencies if needed and installs Chromium into a temporary directory if no browser is already available. The configured frontend and backend coverage gates are both 80%; the command exits unsuccessfully if any suite or gate fails. The latest measured frontend branch coverage was 79.8%, below the 80% gate, so that gate currently fails and needs additional coverage.

### Production image

To smoke-test the combined production image locally:

```sh
docker compose --profile production up --build production-web
```

Open <http://localhost:8081>. This profile uses the Compose PostgreSQL service, applies migrations, and seeds missing demo accounts and articles on startup. The local profile uses HTTP and disables secure cookies for local testing; it is not a production hosting configuration. A hosted deployment must provide PostgreSQL connection settings, a strong `DJANGO_SECRET_KEY`, allowed hosts, HTTPS CSRF origins, HTTPS and secure cookie settings, and any provider-required TLS settings. The intended Render and Neon deployment remains future work.

## Design Choices

### Frontend

The frontend uses React, TypeScript and Vite. React components and hooks use the shared services layer for application operations, keeping UI rendering and form state separate from HTTP details. React Router provides page navigation, and TanStack Query coordinates server state and refreshes after changes. Zod schemas validate form data at the UI boundary.

### Backend

The API uses Django REST Framework with explicit serializers, URL routes, permission checks and an OpenAPI contract at the repository root. Account, post and core concerns are kept in separate Django apps. Migrations describe schema changes, and a management command handles repeatable demo-data seeding.

#### Why Django

Django provides a mature relational ORM, migrations, session authentication, CSRF support, password hashing, permissions and an admin interface. DRF adds serializers and API views for the REST contract. These built-in components fit the assignment's CRUD and authentication needs while reducing custom security-sensitive infrastructure.

#### How the design applies SOLID

The frontend services interface separates the screens from their data operations, and the backend splits account, post and shared API concerns into focused modules. Serializers handle input and output validation, views coordinate requests and permissions, and models own persistent data constraints. These boundaries support single-purpose modules and make API behavior replaceable and testable without coupling components directly to storage.

### Database

#### Why PostgreSQL

PostgreSQL is the persistent database for local Compose, backend tests and production-image operation. It supports relational constraints and transactions for account and post ownership, and provides full-text search used by article discovery. Backend tests use PostgreSQL rather than SQLite so database-dependent behavior is exercised in the intended environment.

### Code structure and best practices

`frontend/src/` separates pages, reusable components, features, hooks, services, types and utilities. `backend/accounts/`, `backend/posts/` and `backend/core/` separate application domains and shared API behavior. `openapi.yaml` is the API agreement. The code uses typed frontend contracts, backend serializers, migrations, automated formatting and lint checks, and avoids direct network calls from UI components.

### CRUD functionality

Users can register and sign in, browse paginated published articles, search and filter them, view article details, and manage their own drafts and published posts. Post writes support create, update, publish/unpublish and delete operations. Backend permissions enforce ownership, while PostgreSQL stores users, posts and tags.

### User experience

The interface adapts to desktop and mobile layouts, provides navigation for discovery and post management, and includes forms for account and post operations. Search, sorting, pagination, Markdown preview and inline validation support the main reading and authoring flows. Synthetic demo accounts and articles provide preloaded data for local testing.

### Security

The API uses Django password hashing and session cookies. Unsafe session-authenticated requests require CSRF protection; production settings enable secure cookies and HTTPS protections. API permissions protect author operations and post ownership. Demo credentials are synthetic and must not be reused for real accounts. Secrets are supplied through environment settings and must not be committed.

### Error handling and logging

The API returns a consistent error envelope with an error code, readable message, optional field errors and a request ID. Validation errors are reported at the API and form boundaries, and authentication/authorization responses are handled explicitly. Structured backend logging includes request IDs to help correlate a request with its server-side logs.

### Evaluation criteria

- **Code structure and best practices:** the frontend services boundary, typed contracts and Django app separation keep responsibilities organized.
- **Functionality:** account flows, article discovery and post CRUD are implemented against the API and PostgreSQL.
- **User experience and security:** responsive layouts, validation, session authentication, CSRF protection and ownership permissions address the user-facing and security requirements.
- **Error handling and security:** API errors use a consistent response shape; backend validation, authentication controls and request-correlated logs support diagnosis and safe operation.
- **Bonus points:** containerized local and combined production-image workflows, authentication, PostgreSQL search and automated browser tests extend the assignment baseline.

## Additional features

- Session-based registration, login, logout, profile updates and password changes.
- Synthetic demo accounts and articles seeded into PostgreSQL on container startup.
- PostgreSQL full-text search, filtering, sorting and pagination.
- Frontend unit/component tests and Playwright browser tests; backend Django API tests against PostgreSQL.
- Frontend and backend coverage reports with configured 80% minimum thresholds. The current frontend branch coverage is below its threshold, as noted under test execution above.
- ESLint and Prettier for frontend code, plus Ruff and mypy for backend checks. TypeScript type checking and production frontend builds are available through the frontend package scripts.
- OpenAPI API documentation, Django admin, and a database-backed health endpoint.

## Further work

CI workflows, image publishing and deployment are not yet implemented. Planned work includes automated pull-request checks, publishing and scanning container images, deploying the combined web image with a managed PostgreSQL database, and verifying migrations, seeded demo content and browser flows in the hosted environment. Monitoring, alerting, centralized log retention and operational dashboards should be added with deployment so service health, database connectivity, errors and performance can be observed.
