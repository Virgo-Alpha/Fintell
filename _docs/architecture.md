# Architecture

Fintell is a single-origin web application. Vite builds the React, TypeScript and Tailwind frontend; Django REST Framework implements the versioned API; PostgreSQL stores accounts, posts and tags. In production, Nginx serves the built SPA and proxies `/api/`, `/admin/` and `/health/` to Gunicorn/Django inside the combined Docker image. Render runs that image and Neon supplies managed PostgreSQL.

## Frontend structure

`frontend/src` separates routes/pages, reusable UI, domain features, hooks and services. Components use service interfaces for data access. The default adapter uses the synthetic mock service for frontend development. Setting `VITE_API_MODE=http` selects the HTTP adapter, which uses same-origin `/api/v1/` paths, session cookies and CSRF protection. Vite proxies API and health calls to Django during standalone HTTP development. The root [`openapi.yaml`](../openapi.yaml) is the contract for the HTTP adapter and backend.

## Backend structure

`backend/` contains Django project configuration and focused `accounts`, `posts` and `core` apps. Serializers validate request and response data, views coordinate HTTP behavior, permissions enforce ownership, and models/migrations describe persisted state. PostgreSQL full-text search supports discovery. The startup command applies migrations, collects static files and idempotently seeds synthetic accounts and posts before starting web processes.

## Request and data flow

The browser calls frontend services; the HTTP service sends JSON requests to `/api/v1/`. Django authenticates sessions, validates input and permissions, and reads or writes PostgreSQL. Unsafe cookie-authenticated requests carry the CSRF token. The mock adapter implements the same service interface without contacting a backend. Production uses only the HTTP adapter and the external PostgreSQL database.

See [the deployment guide](render-deployment.md), [security notes](SECURITY.md), and [design-system notes](design-system.md) for operational details.
