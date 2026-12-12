# Repository guidance

Follow the ordered project plan in `_docs/tasks.md`. Complete and verify the frontend work from `_docs/01-frontend-generator.md` before starting the backend and database work from `_docs/02-sequential-implementation-tasks.md`.

## Project structure and stack

- `frontend/` is the standalone React, TypeScript and Vite application. Run it with `cd frontend && npm i && npm run dev`.
- `backend/` is the future Django REST Framework application and PostgreSQL database work. The current Express/Drizzle files are imported scaffolding and conflict with the agreed Django/PostgreSQL plan; do not extend them as the target backend. Replace or adapt them during backend bootstrap.
- `_docs/` holds supporting project documentation. Keep README files with the project they describe; the root `openapi.yaml` and this `AGENTS.md` stay at the root as requested.
- The root `openapi.yaml` is the authoritative contract for the frontend HTTP adapter and the future backend.

## Project constraints

- Keep the frontend runnable in mock mode without a backend or database. Preserve its synthetic demo accounts, posts, tags and mock service for demonstrations and later database seeding.
- Keep all backend access behind the frontend services layer. UI components and hooks must not call `fetch` directly or access mock storage and fixtures directly.
- The HTTP adapter uses relative `/api/v1/` paths, session cookies and CSRF protection as defined by the OpenAPI contract.
- Follow the sequence in `_docs/tasks.md`; do not start backend/database implementation before its frontend prerequisites are complete.
- Keep the agreed scope and deferred features in the 01 and 02 plans. If existing code or documentation conflicts with those plans, record and resolve the conflict instead of silently changing the target stack or scope.
- Never commit real credentials, session data, or secrets. Demo accounts are synthetic only.
