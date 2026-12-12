1. Audit and finish the imported frontend in `frontend/`: verify the React, strict TypeScript and Vite setup, responsive design, accessibility, lint/format scripts and existing workflows, then resolve gaps while preserving mock mode and its synthetic seed data.
2. Finalize the root OpenAPI contract and typed frontend services before backend implementation. Keep the mock and HTTP adapters aligned, including session cookies, CSRF, errors, pagination, ownership and validation.
3. Complete the application shell, routes, navigation, authentication guards and safe post-login return paths.
4. Complete homepage discovery with list/grid views, search, tag and author filters, sorting, URL-backed query state, pagination, and loading, empty and error states.
5. Complete safe article detail rendering and owner-only draft, edit, publish, unpublish and delete actions.
6. Complete the create/edit workflow with Markdown editing and preview, draft and publish actions, validation, feedback and unsaved-change handling.
7. Complete the authenticated My Posts view, including status filters, pagination and post management actions.
8. Complete registration, login, logout, account settings, password changes and public author profiles while keeping private account data private.
9. Complete frontend unit, component, mock-service, HTTP adapter and Playwright coverage for the planned flows, error cases, ownership rules, mobile layout and accessibility.
10. Verify the standalone mock-mode frontend from a clean install. Keep its npm lockfile, environment example, scripts and generated OpenAPI types current, and document the setup, demo accounts, adapter modes and mock limitations in the frontend README.
11. Bootstrap the planned Django REST Framework backend and PostgreSQL development environment with modular `accounts`, `posts` and `core` apps, `drf-spectacular`, psycopg, pytest-django, Ruff and mypy/django-stubs. Replace or adapt the existing Express/Drizzle scaffolding, which does not match the selected backend stack, and keep secrets out of source control.
12. Implement the custom user, post and tag models, including private email, display name, bio, stable unique slug, Markdown content, derived fields, publication state, timestamps and search vector. Add constraints, indexes, migrations and an opt-in synthetic seed command, and use PostgreSQL for database and search tests.
13. Implement registration, login, logout, current-user and profile updates, password changes, public author profiles, session security and CSRF enforcement to match the contract.
14. Implement post creation, retrieval, update, deletion and publish/unpublish transitions with server-managed fields, validation, tag handling and strict draft ownership.
15. Implement PostgreSQL full-text search across titles and article bodies, safe snippets, filters, deterministic sorting, tag discovery and 12-item pagination without exposing drafts.
16. Standardize API routing, response and error formats, status codes, throttling, health checks and generated API documentation; validate the backend schema against the root contract.
17. Harden backend security, structured redacted logging, request limits, authorization, query efficiency and visibility-safe caching, with tests for the security and performance rules.
18. Integrate the frontend HTTP adapter with Django through the Vite development proxy and verify account, author, article, search and pagination flows against PostgreSQL without changing the mock workflows.
19. Complete backend API and database tests, frontend tests and real-stack end-to-end tests. Enforce the planned coverage and lint/type-check gates without claiming unrun checks passed.
20. Containerize the frontend, Django backend and PostgreSQL for local development, then provide the production image and migration/health behavior described in the deployment plan.
21. Add GitHub Actions for dependency installation, linting, type checks, frontend/backend tests, contract checks, end-to-end tests, image builds and vulnerability scanning; publish validated images with traceable tags.
22. Deploy manually to Render with Neon PostgreSQL after verifying current platform limits and requirements. Configure production settings, migrations, HTTPS, health checks and verify the deployed account and article workflows.
23. Finish the root README and supporting architecture, design, security, plan and process documentation. Keep commands and claims aligned with verified behavior, the root API contract and the assignment criteria.
24. Run final clean-install, quality, test, container and deployment checks; inspect for secrets and accidental artifacts, document remaining gaps, and complete the GitHub submission, including sending the repository link by email if required by the assignment.
