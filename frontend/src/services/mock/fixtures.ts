import { computeReadingTime, createExcerpt } from "@/lib/markdown";
import type { PostStatus } from "@/services/contracts";

export interface StoredMockUser {
  id: string;
  username: string;
  email: string;
  display_name: string;
  bio: string;
  created_at: string;
}

export interface StoredMockPost {
  id: string;
  slug: string;
  title: string;
  content: string;
  excerpt: string;
  status: PostStatus;
  tags: string[];
  author_username: string;
  reading_time_minutes: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

/**
 * Clearly labelled synthetic demo accounts.
 * Passwords live only in memory (never written to localStorage).
 */
export const SYNTHETIC_DEMO_CREDENTIALS: ReadonlyArray<{
  username: string;
  displayName: string;
  password: string;
  roleNote: string;
}> = [
  {
    username: "elena_vance",
    displayName: "Elena Vance",
    password: "DemoPass123!",
    roleNote: "Synthetic demo author (8 published, 2 drafts)",
  },
  {
    username: "marcus_chen",
    displayName: "Marcus Chen",
    password: "DemoPass123!",
    roleNote: "Synthetic demo author (5 published, 1 draft)",
  },
  {
    username: "priya_nair",
    displayName: "Priya Nair",
    password: "DemoPass123!",
    roleNote: "Synthetic demo author (3 published)",
  },
];

export function createSeedUsers(): StoredMockUser[] {
  return [
    {
      id: "usr_elena_01",
      username: "elena_vance",
      email: "elena.vance@demo.fintell.invalid",
      display_name: "Elena Vance",
      bio: "Principal systems writer at Fintell. Exploring editorial typography, durable web architecture, and calm software design.",
      created_at: "2025-01-12T09:00:00.000Z",
    },
    {
      id: "usr_marcus_02",
      username: "marcus_chen",
      email: "marcus.chen@demo.fintell.invalid",
      display_name: "Marcus Chen",
      bio: "Backend architect and PostgreSQL enthusiast writing about query planners, API contracts, and pragmatic distributed systems.",
      created_at: "2025-02-04T14:30:00.000Z",
    },
    {
      id: "usr_priya_03",
      username: "priya_nair",
      email: "priya.nair@demo.fintell.invalid",
      display_name: "Priya Nair",
      bio: "Product strategist focused on long-form reading workflows, accessibility standards, and sustainable engineering teams.",
      created_at: "2025-03-19T11:15:00.000Z",
    },
  ];
}

interface RawPostSeed {
  id: string;
  slug: string;
  title: string;
  author_username: string;
  status: PostStatus;
  tags: string[];
  created_at: string;
  updated_at: string;
  published_at: string | null;
  content: string;
}

const RAW_POST_SEEDS: RawPostSeed[] = [
  {
    id: "post_01",
    slug: "designing-calm-reading-interfaces",
    title: "Designing Calm Reading Interfaces for Long-Form Thought",
    author_username: "elena_vance",
    status: "published",
    tags: ["design", "typography", "editorial"],
    created_at: "2026-11-28T08:30:00.000Z",
    updated_at: "2026-11-28T09:15:00.000Z",
    published_at: "2026-11-28T09:15:00.000Z",
    content: `## Why restraint matters in editorial software

Most publishing tools compete for attention with chrome, badges, and floating toolbars. When a reader sits down with a two-thousand-word essay, every stray border steals focus from the argument on the page.

> Good typography is invisible until it breaks. Great editorial layout makes a complex idea feel effortless to follow.

### Practical measurements that hold up

- Keep the primary reading measure between **62 and 72 characters** per line.
- Pair a crisp humanist sans-serif for navigation with a high-legibility serif for long-form prose.
- Reserve accent color for interactive commitments: publishing, links, and active filters.

### Respecting reader preferences

Supporting system light and dark themes without harsh pure-black or pure-white glare reduces eye fatigue over extended sessions. Pair that with semantic landmarks and clear keyboard focus indicators so every reader can navigate comfortably.`,
  },
  {
    id: "post_02",
    slug: "contract-first-apis-with-openapi-and-typescript",
    title: "Contract-First APIs with OpenAPI 3.0 and TypeScript",
    author_username: "marcus_chen",
    status: "published",
    tags: ["architecture", "typescript", "api"],
    created_at: "2026-11-25T13:00:00.000Z",
    updated_at: "2026-11-25T16:40:00.000Z",
    published_at: "2026-11-25T16:40:00.000Z",
    content: `## Stopping frontend and backend drift before it starts

When a React frontend and a Django REST Framework backend evolve in parallel, undocumented payload changes are the fastest way to break production. Defining an OpenAPI 3.0 contract first turns the API boundary into a shared, reviewable artifact.

### Centralizing every network call

Instead of sprinkling \`fetch\` calls inside React components, place a single typed services layer between your UI and the transport. That boundary makes it trivial to swap a stateful mock adapter for the real HTTP adapter using a single environment variable.

\`\`\`ts
export interface PostsService {
  listPublished(query?: PostListQuery): Promise<PaginatedPostList>;
  getBySlug(slug: string): Promise<PostDetail>;
}
\`\`\`

### Error normalization

Every endpoint should return a predictable error envelope containing \`code\`, \`message\`, and optional \`field_errors\`. Forms can then bind server-side validation messages directly onto inputs without brittle string parsing.`,
  },
  {
    id: "post_03",
    slug: "postgresql-full-text-search-beyond-like",
    title: "PostgreSQL Full-Text Search: Moving Beyond ILIKE",
    author_username: "marcus_chen",
    status: "published",
    tags: ["postgresql", "search", "backend"],
    created_at: "2026-11-22T10:00:00.000Z",
    updated_at: "2026-11-22T12:20:00.000Z",
    published_at: "2026-11-22T12:20:00.000Z",
    content: `## Why substring scans stall at scale

Using \`ILIKE '%term%'\` forces sequential scans across every article body. PostgreSQL ships with native \`tsvector\` indexing, stemming, and weighted ranking via \`ts_rank_cd\`.

### Weighting titles over body text

1. Assign weight **A** to the article title so headline matches float to the top.
2. Assign weight **B** to normalized tags.
3. Assign weight **C** to the full Markdown body stripped of syntax tokens.

### Safe highlighting without raw HTML

Rather than injecting unescaped \`<mark>\` HTML from the database into React, return plain-text snippets alongside character offset ranges. The client renders highlighted spans safely with zero XSS surface.`,
  },
  {
    id: "post_04",
    slug: "accessible-markdown-editors-for-the-web",
    title: "Building Accessible Markdown Editors Without Raw HTML Risks",
    author_username: "priya_nair",
    status: "published",
    tags: ["accessibility", "markdown", "frontend"],
    created_at: "2026-11-19T15:10:00.000Z",
    updated_at: "2026-11-19T17:00:00.000Z",
    published_at: "2026-11-19T17:00:00.000Z",
    content: `## Security and usability belong together

Writers love Markdown because it stays readable as plain text while supporting headings, blockquotes, lists, and code blocks. Yet naive Markdown pipelines often allow raw HTML or \`javascript:\` links.

### Hardening the renderer

- Disable raw HTML passthrough so user-authored angle brackets render as literal text.
- Validate every link URL against an allowlist of \`https:\`, \`http:\`, and \`mailto:\`.
- Block embedded remote images when media hosting is out of scope.

### Keyboard-friendly formatting toolbars

Every toolbar button needs an explicit accessible label, clear focus rings, and predictable cursor restoration after wrapping selected text.`,
  },
  {
    id: "post_05",
    slug: "cookie-sessions-and-csrf-in-modern-spas",
    title: "Cookie Sessions and CSRF Protection in Modern React SPAs",
    author_username: "marcus_chen",
    status: "published",
    tags: ["security", "api", "backend"],
    created_at: "2026-11-16T09:45:00.000Z",
    updated_at: "2026-11-16T11:30:00.000Z",
    published_at: "2026-11-16T11:30:00.000Z",
    content: `## Keeping credentials out of localStorage

Storing bearer tokens in \`localStorage\` exposes them to any third-party script running on the page. HttpOnly session cookies paired with CSRF double-submit verification remain a battle-tested pattern for Django REST Framework applications.

### The request lifecycle

1. Call \`GET /api/v1/auth/csrf/\` to seed the \`csrftoken\` cookie before issuing any state-changing request.
2. Send \`credentials: "include"\` on every API request.
3. Attach the \`X-CSRFToken\` header on \`POST\`, \`PATCH\`, and \`DELETE\` calls.

Always remember that DRF's \`SessionAuthentication\` may respond with either \`401\` or \`403\` when an unauthenticated user hits a protected endpoint, so your client error handler should treat both gracefully.`,
  },
  {
    id: "post_06",
    slug: "why-stable-slugs-protect-reader-trust",
    title: "Why Stable Article Slugs Protect Reader Trust",
    author_username: "elena_vance",
    status: "published",
    tags: ["editorial", "architecture", "writing"],
    created_at: "2026-11-13T11:00:00.000Z",
    updated_at: "2026-11-13T11:45:00.000Z",
    published_at: "2026-11-13T11:45:00.000Z",
    content: `## Cool URIs do not change when you polish a headline

Authors routinely refine a headline after publishing. If the URL slug regenerates on every title edit, bookmarks break, citations rot, and shared links return 404s.

### Rules for durable slugs

- Generate a globally unique slug once at draft creation time.
- Keep the slug immutable across subsequent title edits.
- Reserve application route segments like \`mine\`, \`write\`, and \`edit\` so user content never collides with navigation paths.`,
  },
  {
    id: "post_07",
    slug: "url-driven-state-for-search-and-pagination",
    title: "URL-Driven State for Search, Filters, and Pagination",
    author_username: "priya_nair",
    status: "published",
    tags: ["frontend", "react", "ux"],
    created_at: "2026-11-10T14:20:00.000Z",
    updated_at: "2026-11-10T15:05:00.000Z",
    published_at: "2026-11-10T15:05:00.000Z",
    content: `## Make every discovery view shareable

When search queries, tag filters, sort order, and page numbers live only in React \`useState\`, hitting the browser Back button wipes out the reader's place.

### Synchronizing with query parameters

Store \`q\`, \`tag\`, \`author\`, \`sort\`, and \`page\` in the URL search string. Debounce text input updates, reset \`page\` back to \`1\` whenever a filter changes, and default sorting to \`relevance\` while searching and \`newest\` while browsing.`,
  },
  {
    id: "post_08",
    slug: "testing-react-apps-with-msw-and-vitest",
    title: "Testing React Services Layers with MSW and Vitest",
    author_username: "marcus_chen",
    status: "published",
    tags: ["testing", "typescript", "frontend"],
    created_at: "2026-11-06T08:00:00.000Z",
    updated_at: "2026-11-06T10:15:00.000Z",
    published_at: "2026-11-06T10:15:00.000Z",
    content: `## Verify both adapters against the same expectations

A mock service is only valuable if it honors the exact same contract as the HTTP adapter. Mock Service Worker (MSW) intercepts real \`fetch\` calls in Vitest so you can verify CSRF headers, query strings, and error normalization for 400, 401, 403, 404, 429, and 500 responses.

### Deterministic fixtures

Reset local storage and in-memory state between tests so test order never introduces flaky assertions.`,
  },
  {
    id: "post_09",
    slug: "the-craft-of-technical-editing",
    title: "The Quiet Craft of Technical Editing",
    author_username: "elena_vance",
    status: "published",
    tags: ["writing", "editorial"],
    created_at: "2026-11-02T16:00:00.000Z",
    updated_at: "2026-11-02T17:30:00.000Z",
    published_at: "2026-11-02T17:30:00.000Z",
    content: `## Cutting the throat-clearing paragraph

Most first drafts spend two paragraphs warming up before stating the thesis. Delete the warm-up and open with the concrete problem your reader actually faces.

### Structure for scanners and deep readers alike

Use descriptive subheadings that summarize the takeaway of each section rather than vague labels like "Overview" or "Details".`,
  },
  {
    id: "post_10",
    slug: "tanstack-query-cache-hygiene-on-logout",
    title: "TanStack Query Cache Hygiene Across Account Transitions",
    author_username: "elena_vance",
    status: "published",
    tags: ["react", "security", "frontend"],
    created_at: "2026-10-29T10:30:00.000Z",
    updated_at: "2026-10-29T11:40:00.000Z",
    published_at: "2026-10-29T11:40:00.000Z",
    content: `## Never leak private drafts across sessions

When an author signs out on a shared workstation, stale React Query cache entries for \`posts/mine\` or private draft details can briefly flash for the next user if not cleared.

### Clearing private queries

Include filter and pagination parameters in every query key, invalidate public and private keys after mutations, and clear private queries immediately on logout or account switch.`,
  },
  {
    id: "post_11",
    slug: "designing-dark-mode-without-harsh-contrast",
    title: "Designing Dark Mode Without Harsh Contrast",
    author_username: "priya_nair",
    status: "published",
    tags: ["design", "accessibility", "ux"],
    created_at: "2026-10-25T12:15:00.000Z",
    updated_at: "2026-10-25T13:00:00.000Z",
    published_at: "2026-10-25T13:00:00.000Z",
    content: `## Warm charcoal beats pure black

Pure white text on pure black causes halation for many readers, especially in dim rooms. A deep slate or warm charcoal surface paired with soft off-white ink maintains WCAG AA contrast while feeling restful over long reading sessions.

Always honor \`prefers-color-scheme\` on first visit and persist explicit user toggles in \`localStorage\`.`,
  },
  {
    id: "post_12",
    slug: "pragmatic-zod-validation-for-forms-and-apis",
    title: "Pragmatic Zod Validation for Forms and API Payloads",
    author_username: "marcus_chen",
    status: "published",
    tags: ["typescript", "frontend", "architecture"],
    created_at: "2026-10-21T09:00:00.000Z",
    updated_at: "2026-10-21T10:00:00.000Z",
    published_at: "2026-10-21T10:00:00.000Z",
    content: `## Client validation guides; server validation decides

React Hook Form paired with Zod schemas gives writers immediate feedback on title length, tag limits, and password confirmation. Still, the backend remains authoritative, so every form must gracefully map server \`field_errors\` onto the exact field that failed.`,
  },
  {
    id: "post_13",
    slug: "preventing-open-redirects-in-auth-flows",
    title: "Preventing Open Redirects in Post-Login Return Paths",
    author_username: "elena_vance",
    status: "published",
    tags: ["security", "frontend"],
    created_at: "2026-10-17T14:00:00.000Z",
    updated_at: "2026-10-17T14:50:00.000Z",
    published_at: "2026-10-17T14:50:00.000Z",
    content: `## Validate every redirect target

Preserving the page a user tried to visit before signing in is great UX, but blindly redirecting to a \`next\` query parameter opens the door to phishing links like \`?next=//evil.example\`.

Only permit single-slash internal paths and reject protocol-relative or control-character strings before navigating.`,
  },
  {
    id: "post_14",
    slug: "writing-clear-error-states-and-empty-states",
    title: "Writing Clear Error States and Empty States",
    author_username: "elena_vance",
    status: "published",
    tags: ["ux", "writing", "design"],
    created_at: "2026-10-12T11:30:00.000Z",
    updated_at: "2026-10-12T12:10:00.000Z",
    published_at: "2026-10-12T12:10:00.000Z",
    content: `## Every dead end deserves a next step

An empty search result should distinguish between "no articles exist yet" and "no articles match your current filters", offering a one-click way to clear filters. Likewise, network failures should offer an explicit Retry button rather than a silent spinner.`,
  },
  {
    id: "post_15",
    slug: "why-drafts-stay-private-until-explicit-publish",
    title: "Why Drafts Should Stay Private Until Explicitly Published",
    author_username: "elena_vance",
    status: "published",
    tags: ["editorial", "ux"],
    created_at: "2026-10-08T08:45:00.000Z",
    updated_at: "2026-10-08T09:30:00.000Z",
    published_at: "2026-10-08T09:30:00.000Z",
    content: `## Separating thinking from publishing

Writers need a safe workspace to save half-formed outlines without worrying that unfinished sentences will leak into public search results. Requiring non-blank content only at publish time lets authors capture titles and notes freely while keeping public feeds high signal.`,
  },
  {
    id: "post_16",
    slug: "building-portable-frontends-without-vendor-lockin",
    title: "Building Portable Frontends Without Vendor Lock-In",
    author_username: "elena_vance",
    status: "published",
    tags: ["architecture", "frontend"],
    created_at: "2026-10-03T15:20:00.000Z",
    updated_at: "2026-10-03T16:00:00.000Z",
    published_at: "2026-10-03T16:00:00.000Z",
    content: `## Standard tools outlive hype cycles

A Vite + React + TypeScript application backed by a clean OpenAPI contract and standard REST semantics can be cloned, tested, and deployed anywhere without proprietary runtime shims. Keeping dependencies lean and well-typed pays dividends for years.`,
  },
  // Drafts (never visible in public lists or to non-owners)
  {
    id: "post_17",
    slug: "editorial-checklists-for-distributed-teams",
    title: "Editorial Checklists for Distributed Engineering Teams",
    author_username: "elena_vance",
    status: "draft",
    tags: ["editorial", "writing"],
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-02T14:20:00.000Z",
    published_at: null,
    content: `## Draft notes

- Verify every code snippet compiles under strict TypeScript.
- Check reading time and trim redundant transitions.
- Confirm all links use HTTPS and point to canonical documentation.`,
  },
  {
    id: "post_18",
    slug: "notes-on-serif-pairing-2027",
    title: "Working Notes on Serif Pairing for Technical Essays",
    author_username: "elena_vance",
    status: "draft",
    tags: ["typography", "design"],
    created_at: "2026-12-05T09:15:00.000Z",
    updated_at: "2026-12-05T09:15:00.000Z",
    published_at: null,
    content: "",
  },
  {
    id: "post_19",
    slug: "drf-throttling-and-retry-headers",
    title: "Django REST Framework Throttling and Retry-After Semantics",
    author_username: "marcus_chen",
    status: "draft",
    tags: ["backend", "api"],
    created_at: "2026-12-04T18:00:00.000Z",
    updated_at: "2026-12-04T18:45:00.000Z",
    published_at: null,
    content: `## Rate limiting notes

Documenting how DRF \`ScopedRateThrottle\` returns HTTP 429 responses and how the Fintell HTTP adapter surfaces friendly retry guidance without losing form state.`,
  },
];

export function createSeedPosts(): StoredMockPost[] {
  return RAW_POST_SEEDS.map((seed) => ({
    ...seed,
    excerpt: createExcerpt(seed.content),
    reading_time_minutes: computeReadingTime(seed.content),
  }));
}
