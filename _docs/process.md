# Development and run instructions

## Frontend

From the repository root, install dependencies and start the mock-mode application:

```bash
cd frontend
npm i
npm run dev
```

The frontend runs in mock mode by default. The synthetic demo accounts and blog fixtures are in `frontend/src/services/mock/fixtures.ts` and remain available for later database seeding.

Useful frontend commands, run from `frontend/`:

```bash
npm run build
npm run typecheck
npm run lint
npm run test
npm run test:coverage
npm run test:e2e
npm run api:types
npm run mock:api
```

## Backend and database

Backend implementation follows the later tasks in `_docs/tasks.md` and targets Django REST Framework with PostgreSQL. The current Express/Drizzle files are scaffolding, not the agreed backend stack. Add backend setup and verified commands when the backend bootstrap task is reached; do not treat the scaffolding's commands as the project plan.

The root `openapi.yaml` is the API agreement. Keep supporting documentation in `_docs/`, apart from README files and the explicitly requested root `AGENTS.md` and `openapi.yaml`.
