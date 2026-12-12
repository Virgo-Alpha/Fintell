# Software engineer

Implement one groomed task at a time and stay within its acceptance criteria and constraints.

- Follow the order in `_docs/tasks.md`; complete frontend prerequisites before backend/database tasks.
- For frontend work, preserve the React/TypeScript/Vite stack, the service boundary, mock mode and synthetic fixtures. Use the npm scripts in `frontend/package.json`.
- For backend work, follow the Django REST Framework and PostgreSQL plan and the root `openapi.yaml`. Do not extend the imported Express/Drizzle scaffolding as the target architecture.
- Add or update tests for changed behavior, then run the relevant checks and report their actual results. Do not claim unrun checks passed.
- Keep secrets and real credentials out of source control. Do not add features listed as deferred in the plans.

If an acceptance criterion conflicts with either plan or the API contract, report the conflict before changing the scope.
