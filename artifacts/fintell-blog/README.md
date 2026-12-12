# Fintell — Blog Post Management Platform

A responsive, text-first React + TypeScript blog post management platform designed for seamless integration with a future Django REST Framework (DRF) + PostgreSQL backend. Runs completely standalone out of the box via a stateful mock services layer.

## Quick Start

```bash
npm ci
npm run dev
```

Or inside this pnpm workspace:

```bash
pnpm --filter @workspace/fintell-blog run dev
```

The app starts in **mock mode** by default (`VITE_API_MODE=mock`) with 16 realistic published articles, 3 drafts, and 3 synthetic demo authors.

## Synthetic Demo Accounts (Mock Mode Only)

These accounts are **synthetic demo fixtures** and are never used in production HTTP mode:

| Username | Password | Role |
|---|---|---|
| `elena_vance` | `DemoPass123!` | Demo author (8 published, 2 drafts) |
| `marcus_chen` | `DemoPass123!` | Demo author (5 published, 1 draft) |
| `priya_nair` | `DemoPass123!` | Demo author (3 published) |

- Demo posts and profile edits persist in `localStorage` under the versioned namespace `fintell:demo:v1:*`.
- Mock session identity is stored separately under `fintell:demo:v1:session_username` (passwords and tokens are **never** written to `localStorage`).
- Newly registered accounts and password changes live in memory only and reset on page reload; seeded demo logins remain available.
- Use **Settings → Reset demo data** to restore the seeded baseline at any time.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start Vite development server |
| `npm run build` | Build production bundle |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across `src/` |
| `npm run format` | Format source files with Prettier |
| `npm run test` | Run Vitest unit, component, mock, and MSW HTTP adapter tests |
| `npm run test:coverage` | Run tests with 80% coverage threshold enforcement |
| `npm run test:e2e` | Run Playwright end-to-end tests in mock mode |
| `npm run api:types` | Regenerate `src/types/openapi.generated.ts` from `openapi.yaml` |
| `npm run mock:api` | Start optional Stoplight Prism contract mock server on port 4010 |

## Architecture & Integration Boundary

Every backend operation is centralized in `src/services/`:

```text
src/
  services/
    contracts.ts          # Typed BlogServices interface, ServiceError, domain types from OpenAPI
    index.ts              # Adapter selector via VITE_API_MODE (mock default; http tree-shakes mock)
    mock/                 # Stateful localStorage mock adapter + deterministic fixtures
    http/                 # Real DRF HTTP adapter (/api/v1/, credentials: include, X-CSRFToken)
  features/               # TanStack Query hooks, Zod schemas, Auth/Theme/Services contexts
  components/             # AppShell, SafeMarkdown, MarkdownEditor, Pagination, ConfirmDialog, etc.
  pages/                  # Home, PostDetail, Editor, MyPosts, AuthorProfile, Login, Register, Settings, 404
  lib/                    # Pure utilities (safe URL/Markdown helpers, URL query param mapping, form errors)
  types/                  # OpenAPI-generated TypeScript definitions
openapi.yaml              # OpenAPI 3.0.3 API contract
```

UI components, pages, and hooks **never** call `fetch` directly, read mock `localStorage`, or import mock fixtures.

## Switching Adapters (`mock` vs `http` vs Prism)

1. **Default Mock Mode**: `VITE_API_MODE=mock` (or unset).
2. **Real DRF Backend**: Set `VITE_API_MODE=http` and proxy `/api/v1/` to your Django REST Framework server. The HTTP adapter automatically sends `credentials: "include"`, calls `GET /api/v1/auth/csrf/` before unsafe requests (`POST`, `PATCH`, `DELETE`), attaches `X-CSRFToken`, normalizes `{code, message, field_errors, request_id}` errors, and handles both `401` and `403` for DRF `SessionAuthentication`.
3. **Optional Prism Contract Mode**: Run `npm run mock:api` and proxy `/api/v1/` to `http://localhost:4010` with `VITE_API_MODE=http`.

## Mock Mode Limitations & Remaining Backend Work

- **Search relevance**: Mock search approximates PostgreSQL `tsvector` + `ts_rank_cd` with weighted term scoring across title, tags, and stripped full Markdown body, returning safe plain-text snippets and highlight offset ranges.
- **Credentials**: Mock registration and password changes live in memory only and reset on reload. The mock adapter is not a security boundary and is excluded from `VITE_API_MODE=http` production builds.
- **Next stage (Backend)**: Implement the endpoints in `openapi.yaml` in Django REST Framework with PostgreSQL full-text search, session cookie authentication, CSRF protection, rate limiting (HTTP 429), and server-side ownership permissions.
