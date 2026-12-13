# Final acceptance record

Recorded 13 December 2026 for `main` at `405292e5f79fee444a8e8a1895706ee41f3a89c9`.

## Verification performed

| Area | Command or evidence | Result |
|---|---|---|
| Frontend install/start workflow | `cd frontend && npm i && npm run dev` was used for the standalone app workflow; the default adapter is mock mode. | Successful during project verification. |
| Full local suite | `./runtests` | Passed: frontend unit tests 65; backend pytest 20; desktop/mobile real-API browser suites 3 each; frontend statement coverage 89.61%, branch 80.41%, function 90.17%, line 90.63%; backend coverage 91.00%. Mock browser workflows also passed. |
| Main-branch GitHub CI | [Run 49125505955](https://github.com/Virgo-Alpha/Fintell/actions/runs/49125505955) | Passed test/validation, frontend/backend/production image builds, Trivy scans, and GHCR publication. This run is for the recorded commit. |
| Deployed service | `curl -i https://fintell-1zd3.onrender.com/health/` | HTTP 200; response reports application and database `ok`. |
| Deployed public API | `/api/v1/posts/?page=2`, `?q=backend`, `?q=database`, `?q=search`, and `?tag=postgresql` / `?tag=design` | Paginated/search/tag-filter results returned. |
| Deployed browser workflows | Playwright real-API Chromium desktop: demo shortcuts and seeded account login/logout | 2 passed. Authenticated CRUD/search/filter/publish/unpublish/delete smoke scenario was run against the live service and its temporary record was deleted. |
| Source state | `git status --short` before this documentation update | Clean. Current change set contains documentation only. |
| Deliverables/access | Public repository [Virgo-Alpha/Fintell](https://github.com/Virgo-Alpha/Fintell), live URL above, root `openapi.yaml`, `AGENTS.md`, README, backend/frontend and `_docs/` | Confirmed present and publicly accessible. |

## Deployment acceptance

The project owner separately confirmed completion of the Render restart/redeploy persistence and cold-start checks. The exact procedure and observed cold-start duration were not provided for this record, so no timing or detailed result is claimed. Provider behavior and deployment configuration are documented in [render-deployment.md](render-deployment.md).

No standalone local Docker production-profile or clean-clone-from-a-new-directory run was repeated during this acceptance pass. The Compose suite exercises PostgreSQL and the full app; the CI workflow builds/scans all three images. This record reports those distinctions rather than inferring unrun checks. Repository history was scanned for database URLs containing credentials, private-key headers and AWS access-key patterns; none were found. `git status` showed only the intended documentation change set, with no generated build artifacts or unrelated files.

## Assignment evidence map

- **Code structure & best practices:** React services boundary, Django `accounts`/`posts`/`core` apps, Ruff/mypy/ESLint/TypeScript/Prettier checks; see [architecture](architecture.md), [AGENTS.md](../AGENTS.md) and source trees.
- **Functionality:** account and post CRUD/publish lifecycle, ownership permissions, PostgreSQL persistence, search/filter/pagination; see backend tests and live API smoke checks above.
- **User Experience & Security:** responsive React flows, session/CSRF controls, secure production cookie/HTTPS settings; see [design system](design-system.md), [security](SECURITY.md), frontend tests and live sign-in check.
- **Error Handling & Security:** serializer validation, standardized API errors, request-correlated logs and security headers; see [security](SECURITY.md), backend checks and API tests.
- **Bonus Points:** authentication, PostgreSQL full-text search, OpenAPI, containers, CI and hosted demo; see [CI](ci.md), [deployment](render-deployment.md) and the root README.

## Submission details

Prepared at [submission.md](submission.md). No email or other external submission was sent as part of this repository work.
