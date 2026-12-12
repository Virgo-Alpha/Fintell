# Frontend generator brief — Blog Post Manager

## 1. Objective and boundaries

Build a complete, responsive, runnable React frontend for the Fintell platform. The assignment requires React, forms for adding/updating/deleting posts, responsive list/grid rendering, React state management, and integration with a REST API; routing is a bonus. The backend is Django REST Framework (DRF) with PostgreSQL; this document describes the frontend implementation stage. **Do not build a real backend or database in this stage.** The application must be demonstrable entirely through a stateful mock services implementation. Export all source code to GitHub; avoid proprietary runtime dependencies or platform-specific APIs.

## 2. Mandatory stack

- React + TypeScript (strict mode) + Vite; do not substitute Next.js.
- React Router, Tailwind CSS, shadcn/ui, TanStack Query, React Context and hooks.
- React Hook Form + Zod for forms; ESLint and Prettier.
- Markdown editor with formatting toolbar and live preview; use a safe Markdown renderer (e.g. react-markdown with remark-gfm). Disable raw HTML, unsafe URL schemes and embedded images. No media uploads.
- Vitest, React Testing Library, MSW and Playwright for testing.
- OpenAPI 3.0.3 contract at repository root (`openapi.yaml`); generate TypeScript types with openapi-typescript. Prism is the optional contract mock server for local development; MSW is for HTTP-level tests. Neither replaces the stateful mock service.
- npm lockfile and reproducible scripts; no paid APIs, external authentication, AI features or database services.

## 3. Architecture and non-negotiable integration boundary

Centralize **every backend operation** in one typed services layer. UI components, hooks, route loaders and contexts must not call fetch/axios directly, read mock storage directly or import mock fixtures. Use relative `/api/v1/` URLs in the HTTP adapter, with credentials and CSRF support. Suggested structure:

```text
src/
  app/                 # router, providers, application shell
  pages/
  components/          # shared UI and feature components
  features/            # posts, auth, profile, search; hooks and schemas
  services/
    contracts.ts       # typed interfaces and domain/transport mapping
    index.ts           # selects adapter from configuration
    mock/              # stateful implementation, fixtures, storage
    http/              # real HTTP adapter, centralized request/error handling
  types/               # generated OpenAPI types
  test/                # setup, MSW handlers and fixtures
  lib/                 # pure utilities
openapi.yaml
README.md
AGENTS.md              # optional concise repository instructions
_docs/
```

Define a service interface covering authentication, profiles, post CRUD, publication, tags and search. Implement both adapters against the same interface; mock is default, HTTP is selectable with `VITE_API_MODE=http`. Document `VITE_API_MODE=mock` and optional Prism mode (HTTP adapter pointed at a local proxy to Prism). Never require changing page components to integrate Django. The HTTP adapter must normalize network and API errors and use credentials for session cookies; obtain a CSRF cookie before unsafe requests and send `X-CSRFToken`. Never store production passwords, session IDs or bearer tokens in localStorage.

Mock service requirements: seed realistic articles, authors and tags; simulate latency; return promises and contract-shaped errors; support persistent CRUD, publication transitions, filtering, sorting, pagination and ownership checks. Use a versioned localStorage namespace for demo content and a separate mock-only session flag/identity. Use synthetic demo users only; never persist real credentials. For mock registration/password change, use in-memory credential simulation (document that mock credentials reset on reload; seeded demo login remains available). Expose a development-only reset-demo function/control. The mock is not a security boundary and must be excluded from production HTTP builds or otherwise unreachable in production. Use deterministic fixtures and reset state in tests. Simulate 400/401/403/404/429/500 and network failures in tests; do not randomly fail normal demo requests.

## 4. Numbered implementation tasks

### Task 1 — Bootstrap and design system
- Initialize stack, scripts, strict types, lint and formatting. Provide `npm i`, `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:coverage`, `npm run test:e2e`, `npm run api:types` and `npm run mock:api` (Prism).
- Create clean Medium-inspired text-first design with consistent spacing, typography, reading width, buttons, inputs, tags, dialogs, alerts, skeletons and empty states.
- Responsive mobile-first layouts, accessible keyboard controls, visible focus, semantic headings/landmarks, labels, contrast and reduced-motion support. Use icons with accessible names.
- Light/dark toggle, system preference default, persistence via localStorage. No unnecessary animation, images or visual clutter.

### Task 2 — Define API contract and service adapters
- Draft `openapi.yaml` before wiring pages. Define request/response schemas, examples, status codes, cookie authentication, CSRF header, pagination and error shape. Generate types and implement the services layer described above.
- Proposed endpoint contract (keep consistent across mock, HTTP and subsequent DRF implementation; trailing slashes intentional):

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/auth/csrf/` | Set CSRF cookie |
| POST | `/api/v1/auth/register/` | Register |
| POST | `/api/v1/auth/login/` | Establish session |
| POST | `/api/v1/auth/logout/` | End session |
| GET, PATCH | `/api/v1/auth/me/` | Current user / edit profile |
| POST | `/api/v1/auth/password/change/` | Change password |
| GET | `/api/v1/authors/{username}/` | Public author profile |
| GET | `/api/v1/posts/` | Published posts/search |
| POST | `/api/v1/posts/` | Create own draft |
| GET | `/api/v1/posts/mine/` | Own posts including drafts |
| GET | `/api/v1/posts/{slug}/` | Published detail or owner's draft |
| PATCH, DELETE | `/api/v1/posts/{slug}/` | Owner-only update/delete |
| POST | `/api/v1/posts/{slug}/publish/` | Publish own draft |
| POST | `/api/v1/posts/{slug}/unpublish/` | Return own post to draft |
| GET | `/api/v1/tags/` | Discover available tags |

- List queries: `q`, `tag`, `author`, `sort` (relevance/newest/oldest), `page`; own list additionally supports `status`. Default 12 items/page; public lists never return drafts. Return `{count,next,previous,results}`. Use stable tie-breaking for ordering. Error shape: `{code,message,field_errors,request_id}` with optional fields documented. For DRF session auth, explicitly document whether unauthenticated protected endpoints return 401 or 403; UI handles both.
- Post fields: title, Markdown content, author summary, tags, slug, status, excerpt, reading time, created/updated timestamps, optional published timestamp. List responses omit full Markdown; detail includes it. Server-managed fields are read-only. Use globally unique stable slugs, generated on creation and not changed by title edits. Reserve route segments such as `mine`.
- Proposed validation defaults: title 1–200 characters (trimmed); content maximum 100,000 characters, required and nonblank for publishing; draft may have empty content; max 10 tags, each 1–40 characters, normalized and deduplicated; username 3–150 characters; bio max 500; password at least 8 characters with server validation authoritative. Document these choices in schema and UI. No email verification or password reset; email is private, not exposed in public profiles.
- Search must match title and full article text, not just excerpts. Mock may approximate PostgreSQL relevance; return safe plain-text snippets and match segments/ranges rather than injecting raw HTML. Document mock limitations. Use TanStack Query for server state, cache keys containing filters and pagination, invalidation after mutations, and React Context for auth/theme. Clear private query cache on logout/account changes.

### Task 3 — Application shell and routing
- `/` homepage; `/posts/:slug` article; `/write` create; `/posts/:slug/edit` edit; `/login`; `/register`; `/my-posts`; `/authors/:username`; `/settings` profile/password change; friendly 404.
- Navigation shows brand, search access, theme toggle, login/register or Write/My Posts/account/logout. Mobile navigation must work.
- Route guards for authenticated pages; preserve a safe internal return path after login. Do not treat frontend guards as backend security. Prevent open redirects.

### Task 4 — Homepage and discovery
- List/grid toggle persisted in localStorage. Cards show title, excerpt, author, date, tags and reading time. No images.
- Search input, tag and author filters, relevance/newest/oldest sorting; default newest without search and relevance when searching. Debounce search and reset page when filters change. Keep query state in URL; support browser back/forward and shareable URLs.
- Numbered pagination with Previous/Next; 12 posts/page. Render loading, empty, no-results, error/retry states. Highlight matching text safely. Tag and author links navigate to filtered results or profile.

### Task 5 — Article detail
- Display readable Markdown, title, author, tags, dates and reading time. Render safe links and code/quotes/lists/headings. No raw HTML or remote images.
- Owner-only edit, publish/unpublish and delete controls as appropriate; draft badge and private preview for owner. Other users cannot view drafts or modify posts. Confirm deletion and unpublishing; handle stale/deleted articles gracefully.

### Task 6 — Create/edit workflow
- Shared editor form with title, tags and Markdown content. Toolbar: bold, italic, headings, blockquote, ordered/unordered lists and links. Live preview (tabs on small screens).
- Save draft, preview, publish, update and unpublish. Handle saving edits before publishing; show clear success/error feedback and disable duplicate submissions. Warn on navigation with unsaved changes. No autosave, revisions or scheduling.
- React Hook Form + Zod field validation; map backend field errors onto forms. Avoid rendering user input as executable HTML.

### Task 7 — My Posts
- Authenticated author list of drafts and published posts, status filter, pagination, status badges, edit/view/publish/unpublish/delete actions and confirmation dialog. Refresh relevant queries after mutations; never expose another author's drafts.

### Task 8 — Accounts and profiles
- Registration (username, email, password, confirmation), login, logout, editable display name and bio, authenticated password change (current/new/confirmation). No forgot-password link, email delivery, MFA, verification or social login.
- Public author page shows username/display name, bio and published articles only. No private email. Display account and validation errors without leaking secrets. Mock demo accounts and credentials must be clearly labelled synthetic.

### Task 9 — Frontend tests
- Unit tests for schemas, safe rendering, service utilities and query parameter mapping.
- Component tests for forms, editor, list/grid toggle, search/filter/sort/pagination, theme, loading/empty/error states, ownership controls and route guards.
- Stateful mock service tests: create/edit/delete, draft visibility, publish/unpublish, filtering full content, persistence and ownership denial.
- HTTP adapter tests using MSW: request URLs and payloads, credentials/CSRF behavior, field errors, unauthorized/forbidden, rate limit, server/network failure. Test both adapters against representative shared expectations.
- Playwright E2E in mock mode: anonymous browsing/search; register/login; create draft; preview/publish; search published post; edit/unpublish/delete; logout; verify another user cannot manage posts. Test mobile layout and keyboard interaction. Configure coverage threshold 80% for lines/statements/branches/functions; do not fake results. Add scripts and document any tests not executed.

### Task 10 — Delivery and acceptance
- Run lint, typecheck, unit/component tests, coverage, E2E and production build; fix failures. Verify full app runs without backend or external services (after dependency installation).
- Include README with startup, demo credentials, scripts, architecture, adapter switch, mock limitations and remaining backend work. Include `.env.example`, `.gitignore`, lockfile and OpenAPI contract. Never commit secrets or node_modules.
- Export portable repository code, not screenshots or a prototype. No dead buttons, placeholder pages, fabricated passing tests or hardcoded UI pretending to implement functionality.

## 5. Explicitly out of scope

Real Django/PostgreSQL, authentication infrastructure, email delivery/password reset, production deployment, Docker and comprehensive CI are subsequent tasks. Do not implement media uploads, LGTM/OpenTelemetry, AI plagiarism detection, semantic search, recommendations, Redis, read replicas, autosave, revisions, scheduled publishing, email verification/MFA, editorial moderation workflows, microservices or monetization. Do not add likes, comments, follows, categories, analytics or SEO features without approval.

## 6. Definition of done

A fresh clone can run `cd frontend && npm i && npm run dev` in default mock mode. All routes and workflows above function; mocked state survives reload where documented; UI is responsive and accessible; services boundary is enforced; HTTP adapter can be selected without UI changes; OpenAPI and generated types are committed; tests are runnable and actual results reported. If generator cannot complete a requirement, list the gap explicitly instead of claiming completion.
