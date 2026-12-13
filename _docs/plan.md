# Project plan

The authoritative ordered task plan is [`02-sequential-implementation-tasks.md`](02-sequential-implementation-tasks.md), paired with [`01-frontend-generator.md`](01-frontend-generator.md). The concise issue checklist is [`tasks.md`](tasks.md).

The implementation follows the sequence: complete the frontend and service boundary; implement Django/PostgreSQL and the API contract; integrate and test; containerize; establish CI; deploy to Render and Neon; document and perform final acceptance. Deferred features remain listed in the sequential plan and are not part of the current scope.

## Current state

- Frontend, Django/PostgreSQL API, tests and containers are implemented.
- GitHub Actions validates code and publishes scanned container images from successful main builds.
- The application is hosted at <https://fintell-1zd3.onrender.com/> with Neon PostgreSQL. The deployment guide records the live smoke checks and limitations.
- Final acceptance evidence and unresolved checks are tracked in the task checklist and current deployment/CI docs.
