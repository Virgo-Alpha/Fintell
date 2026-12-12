# Repository guidance

Follow the ordered project plan in _docs/tasks.md. Complete each task's acceptance checks before closing its issue. Tasks 11–20 define the Django/PostgreSQL implementation and integration scope.

## Project structure and stack

- frontend/ is the standalone React, TypeScript and Vite application.
- backend/ is the Django REST Framework application, PostgreSQL models, migrations, management commands and tests.
- _docs/ holds supporting project documentation. Keep README files with the project they describe; the root openapi.yaml and this AGENTS.md stay at the root.
- The root openapi.yaml is the authoritative contract for the frontend HTTP adapter and backend API.

## Project constraints

- Production and Compose container builds must use the HTTP adapter and PostgreSQL. Seed the synthetic demo accounts and articles on startup in both environments. The standalone frontend may retain mock mode for offline development; keep it isolated from container builds.
- Keep all backend access behind the frontend services layer. UI components and hooks must not call fetch directly or access mock storage and fixtures directly.
- The HTTP adapter uses relative /api/v1/ paths, session cookies and CSRF protection as defined by the OpenAPI contract.
- Use PostgreSQL for backend development and tests involving search; do not substitute SQLite.
- Follow the sequence in _docs/tasks.md; keep agreed scope and deferred features in the 01 and 02 plans. Resolve contradictions explicitly rather than changing the target stack silently.
- Never commit real credentials, session data or secrets. Demo accounts are synthetic only.
