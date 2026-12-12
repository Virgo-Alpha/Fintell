# Development and run instructions

## Frontend

Run the complete application with Docker Compose from the repository root:

```bash
docker compose up --build
```

Open http://localhost:8080. Compose starts PostgreSQL, applies Django migrations, and serves the frontend and API through Nginx. Stop the stack with `docker compose down`.

For standalone frontend work, install dependencies and start the mock-mode application:

```bash
cd frontend
npm i
npm run dev
```

The standalone frontend runs in mock mode by default. The synthetic accounts and blog fixtures are in `frontend/src/services/mock/fixtures.ts` and are also loaded into the local Compose database when the backend starts.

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

The backend uses Django REST Framework and PostgreSQL. Local Compose and the production image run migrations and insert missing synthetic demo accounts/posts from the fixture export at startup. Local Compose resets demo accounts/posts to the fixture baseline; production preserves existing edits. Refresh the export with `cd frontend && npm run export:seed-data`.

Run backend tests with `docker compose run --rm backend pytest`. Run frontend unit tests with `cd frontend && npm test`; browser tests use `cd frontend && npm run test:e2e`. The real API browser workflow requires the Compose stack and is documented in the root README.

The root `openapi.yaml` is the API agreement. Keep supporting documentation in `_docs/`, apart from README files and the explicitly requested root `AGENTS.md` and `openapi.yaml`.
