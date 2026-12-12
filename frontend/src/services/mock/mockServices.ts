import {
  buildSearchSnippet,
  computeReadingTime,
  createExcerpt,
  findMatchRanges,
  normalizeTags,
  slugifyTitle,
  stripMarkdown,
  tokenizeSearchQuery,
} from "@/lib/markdown";
import {
  ServiceError,
  type AuthorProfile,
  type AuthUser,
  type BlogServices,
  type ChangePasswordPayload,
  type CreatePostPayload,
  type FieldErrors,
  type LoginPayload,
  type MyPostsQuery,
  type PaginatedPostList,
  type PostDetail,
  type PostListQuery,
  type PostSort,
  type PostSummary,
  type RegisterPayload,
  type TagListResponse,
  type UpdatePostPayload,
  type UpdateProfilePayload,
} from "@/services/contracts";
import {
  SYNTHETIC_DEMO_CREDENTIALS,
  type StoredMockPost,
  type StoredMockUser,
} from "./fixtures";
import { createMockStateStore, type MockStateStore } from "./storage";

const PAGE_SIZE = 12;

export interface MockServiceOptions {
  latencyMs?: number;
  store?: MockStateStore;
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeRequestId(): string {
  return `mock_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function validationError(
  fieldErrors: FieldErrors,
  message = "Please correct the highlighted fields.",
): ServiceError {
  return new ServiceError({
    status: 400,
    code: "validation_error",
    message,
    fieldErrors,
    requestId: makeRequestId(),
  });
}

function computeRelevanceScore(post: StoredMockPost, query: string): number {
  const terms = tokenizeSearchQuery(query);
  if (terms.length === 0) return 0;

  const titleLower = post.title.toLowerCase();
  const bodyPlainLower = stripMarkdown(post.content).toLowerCase();
  const tagsLower = post.tags.map((t) => t.toLowerCase());

  let score = 0;
  for (const term of terms) {
    let matchedAny = false;
    if (titleLower.includes(term)) {
      score += 10;
      if (titleLower.startsWith(term)) score += 3;
      matchedAny = true;
    }
    if (tagsLower.some((t) => t.includes(term))) {
      score += 6;
      matchedAny = true;
    }
    if (bodyPlainLower.includes(term)) {
      // Count occurrences capped at 5
      let count = 0;
      let idx = bodyPlainLower.indexOf(term);
      while (idx !== -1 && count < 5) {
        count++;
        idx = bodyPlainLower.indexOf(term, idx + term.length);
      }
      score += count * 2;
      matchedAny = true;
    }
    // Require all terms to match somewhere for multi-word queries
    if (!matchedAny) return 0;
  }
  return score;
}

export function createMockServices(
  options: MockServiceOptions = {},
): BlogServices {
  const latencyMs = options.latencyMs ?? 120;
  const store = options.store ?? createMockStateStore();

  function getActiveUser(): StoredMockUser | null {
    const username = store.getSessionUsername();
    if (!username) return null;
    const users = store.getUsers();
    return users.find((u) => u.username === username) ?? null;
  }

  function requireActiveUser(): StoredMockUser {
    const user = getActiveUser();
    if (!user) {
      throw new ServiceError({
        status: 401,
        code: "not_authenticated",
        message: "Authentication credentials were not provided.",
        requestId: makeRequestId(),
      });
    }
    return user;
  }

  function toAuthUser(user: StoredMockUser): AuthUser {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      display_name: user.display_name,
      bio: user.bio,
      created_at: user.created_at,
    };
  }

  function findAuthorSummary(username: string, users: StoredMockUser[]) {
    const found = users.find((u) => u.username === username);
    return {
      username,
      display_name: found?.display_name || username,
    };
  }

  function toPostSummary(
    post: StoredMockPost,
    users: StoredMockUser[],
    searchQuery?: string,
  ): PostSummary {
    const summary: PostSummary = {
      id: post.id,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      status: post.status,
      tags: [...post.tags],
      author: findAuthorSummary(post.author_username, users),
      reading_time_minutes: post.reading_time_minutes,
      created_at: post.created_at,
      updated_at: post.updated_at,
      published_at: post.published_at,
    };

    if (searchQuery && searchQuery.trim()) {
      const titleMatches = findMatchRanges(post.title, searchQuery);
      const { snippet, matches: snippetMatches } = buildSearchSnippet(
        post.content,
        searchQuery,
      );
      summary.snippet = snippet;
      summary.title_matches = titleMatches;
      summary.snippet_matches = snippetMatches;
    }

    return summary;
  }

  function toPostDetail(
    post: StoredMockPost,
    users: StoredMockUser[],
  ): PostDetail {
    return {
      ...toPostSummary(post, users),
      content: post.content,
    };
  }

  function paginatePosts(
    posts: StoredMockPost[],
    users: StoredMockUser[],
    page: number,
    searchQuery?: string,
    basePath = "/api/v1/posts/",
  ): PaginatedPostList {
    const safePage = Math.max(1, Math.floor(page || 1));
    const count = posts.length;
    const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
    const start = (safePage - 1) * PAGE_SIZE;
    const slice = posts.slice(start, start + PAGE_SIZE);

    return {
      count,
      next: safePage < totalPages ? `${basePath}?page=${safePage + 1}` : null,
      previous: safePage > 1 ? `${basePath}?page=${safePage - 1}` : null,
      results: slice.map((p) => toPostSummary(p, users, searchQuery)),
    };
  }

  function sortPosts(
    posts: StoredMockPost[],
    sort: PostSort,
    searchQuery?: string,
  ): StoredMockPost[] {
    const list = [...posts];
    const dateKey = (p: StoredMockPost) =>
      new Date(p.published_at || p.updated_at || p.created_at).getTime();

    if (sort === "relevance" && searchQuery?.trim()) {
      return list.sort((a, b) => {
        const scoreDiff =
          computeRelevanceScore(b, searchQuery) -
          computeRelevanceScore(a, searchQuery);
        if (scoreDiff !== 0) return scoreDiff;
        const timeDiff = dateKey(b) - dateKey(a);
        if (timeDiff !== 0) return timeDiff;
        return a.id.localeCompare(b.id);
      });
    }

    if (sort === "oldest") {
      return list.sort((a, b) => {
        const timeDiff = dateKey(a) - dateKey(b);
        if (timeDiff !== 0) return timeDiff;
        return a.id.localeCompare(b.id);
      });
    }

    // newest (default)
    return list.sort((a, b) => {
      const timeDiff = dateKey(b) - dateKey(a);
      if (timeDiff !== 0) return timeDiff;
      return a.id.localeCompare(b.id);
    });
  }

  function generateUniqueSlug(
    title: string,
    existingPosts: StoredMockPost[],
  ): string {
    const base = slugifyTitle(title);
    const taken = new Set(existingPosts.map((p) => p.slug));
    if (!taken.has(base)) return base;
    let suffix = 2;
    while (taken.has(`${base}-${suffix}`)) {
      suffix += 1;
    }
    return `${base}-${suffix}`;
  }

  function validatePostFields(
    input: { title?: string; content?: string; tags?: string[] },
    requireTitle: boolean,
  ): FieldErrors {
    const errors: FieldErrors = {};
    if (requireTitle || input.title !== undefined) {
      const trimmedTitle = (input.title ?? "").trim();
      if (!trimmedTitle) {
        errors.title = ["Title is required."];
      } else if (trimmedTitle.length > 200) {
        errors.title = ["Title must be 200 characters or fewer."];
      }
    }
    if (input.content !== undefined && input.content.length > 100_000) {
      errors.content = ["Content must be 100,000 characters or fewer."];
    }
    if (input.tags !== undefined) {
      if (input.tags.length > 10) {
        errors.tags = ["You can add at most 10 tags."];
      } else if (input.tags.some((t) => t.trim().length > 40)) {
        errors.tags = ["Each tag must be 40 characters or fewer."];
      }
    }
    return errors;
  }

  return {
    mode: "mock",

    auth: {
      async ensureCsrf(): Promise<void> {
        await delay(Math.min(latencyMs, 30));
      },

      async getCurrentUser(): Promise<AuthUser | null> {
        await delay(Math.min(latencyMs, 60));
        const user = getActiveUser();
        return user ? toAuthUser(user) : null;
      },

      async register(payload: RegisterPayload): Promise<AuthUser> {
        await delay(latencyMs);
        const errors: FieldErrors = {};
        const username = (payload.username ?? "").trim();
        const email = (payload.email ?? "").trim().toLowerCase();
        const displayName = (payload.display_name ?? "").trim() || username;
        const password = payload.password ?? "";
        const confirm = payload.password_confirm ?? "";

        if (username.length < 3 || username.length > 150) {
          errors.username = ["Username must be between 3 and 150 characters."];
        } else if (!/^[a-zA-Z0-9_.-]+$/.test(username)) {
          errors.username = [
            "Username may only contain letters, numbers, underscores, dots, and hyphens.",
          ];
        }

        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          errors.email = ["Enter a valid email address."];
        }

        if (password.length < 8) {
          errors.password = ["Password must be at least 8 characters."];
        }

        if (password !== confirm) {
          errors.password_confirm = ["Passwords do not match."];
        }

        const users = store.getUsers();
        if (
          !errors.username &&
          users.some((u) => u.username.toLowerCase() === username.toLowerCase())
        ) {
          errors.username = ["This username is already taken."];
        }
        if (
          !errors.email &&
          users.some((u) => u.email.toLowerCase() === email)
        ) {
          errors.email = ["An account with this email already exists."];
        }

        if (Object.keys(errors).length > 0) {
          throw validationError(errors);
        }

        const newUser: StoredMockUser = {
          id: `usr_${Date.now().toString(36)}`,
          username,
          email,
          display_name: displayName.slice(0, 120),
          bio: "",
          created_at: new Date().toISOString(),
        };

        store.saveUsers([...users, newUser]);
        store.setPassword(username, password);
        store.setSessionUsername(username);
        return toAuthUser(newUser);
      },

      async login(payload: LoginPayload): Promise<AuthUser> {
        await delay(latencyMs);
        const username = (payload.username ?? "").trim();
        const password = payload.password ?? "";

        if (!username || !password) {
          throw validationError({
            ...(username ? {} : { username: ["Username is required."] }),
            ...(password ? {} : { password: ["Password is required."] }),
          });
        }

        const users = store.getUsers();
        const user = users.find(
          (u) => u.username.toLowerCase() === username.toLowerCase(),
        );
        const expectedPassword = user
          ? store.getPassword(user.username)
          : undefined;

        if (!user || expectedPassword !== password) {
          throw new ServiceError({
            status: 401,
            code: "invalid_credentials",
            message: "Invalid username or password.",
            requestId: makeRequestId(),
          });
        }

        store.setSessionUsername(user.username);
        return toAuthUser(user);
      },

      async logout(): Promise<void> {
        await delay(Math.min(latencyMs, 60));
        store.setSessionUsername(null);
      },

      async updateProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
        await delay(latencyMs);
        const active = requireActiveUser();
        const errors: FieldErrors = {};

        const displayName =
          payload.display_name !== undefined
            ? payload.display_name.trim()
            : active.display_name;
        const bio = payload.bio !== undefined ? payload.bio.trim() : active.bio;

        if (displayName.length > 120) {
          errors.display_name = [
            "Display name must be 120 characters or fewer.",
          ];
        }
        if (bio.length > 500) {
          errors.bio = ["Bio must be 500 characters or fewer."];
        }

        if (Object.keys(errors).length > 0) {
          throw validationError(errors);
        }

        const users = store.getUsers();
        const updatedUser: StoredMockUser = {
          ...active,
          display_name: displayName || active.username,
          bio,
        };
        store.saveUsers(
          users.map((u) => (u.username === active.username ? updatedUser : u)),
        );
        return toAuthUser(updatedUser);
      },

      async changePassword(payload: ChangePasswordPayload) {
        await delay(latencyMs);
        const active = requireActiveUser();
        const errors: FieldErrors = {};

        const currentExpected = store.getPassword(active.username);
        if (
          !payload.current_password ||
          payload.current_password !== currentExpected
        ) {
          errors.current_password = ["Current password is incorrect."];
        }
        if (!payload.new_password || payload.new_password.length < 8) {
          errors.new_password = ["New password must be at least 8 characters."];
        }
        if (payload.new_password !== payload.new_password_confirm) {
          errors.new_password_confirm = ["New passwords do not match."];
        }

        if (Object.keys(errors).length > 0) {
          throw validationError(errors);
        }

        store.setPassword(active.username, payload.new_password);
        return { message: "Password updated successfully." };
      },
    },

    authors: {
      async getProfile(username: string): Promise<AuthorProfile> {
        await delay(latencyMs);
        const users = store.getUsers();
        const user = users.find(
          (u) => u.username.toLowerCase() === username.toLowerCase(),
        );
        if (!user) {
          throw new ServiceError({
            status: 404,
            code: "not_found",
            message: "Author not found.",
            requestId: makeRequestId(),
          });
        }
        const publishedCount = store
          .getPosts()
          .filter(
            (p) =>
              p.status === "published" && p.author_username === user.username,
          ).length;

        return {
          username: user.username,
          display_name: user.display_name,
          bio: user.bio,
          published_count: publishedCount,
          created_at: user.created_at,
        };
      },
    },

    posts: {
      async listPublished(
        query: PostListQuery = {},
      ): Promise<PaginatedPostList> {
        await delay(latencyMs);
        const users = store.getUsers();
        const q = query.q?.trim();
        const tag = query.tag?.trim().toLowerCase();
        const author = query.author?.trim().toLowerCase();
        const sort: PostSort = query.sort ?? (q ? "relevance" : "newest");
        const page = query.page ?? 1;

        let filtered = store.getPosts().filter((p) => p.status === "published");

        if (tag) {
          filtered = filtered.filter((p) =>
            p.tags.some((t) => t.toLowerCase() === tag),
          );
        }

        if (author) {
          filtered = filtered.filter(
            (p) => p.author_username.toLowerCase() === author,
          );
        }

        if (q) {
          filtered = filtered.filter((p) => computeRelevanceScore(p, q) > 0);
        }

        const sorted = sortPosts(filtered, sort, q);
        return paginatePosts(sorted, users, page, q, "/api/v1/posts/");
      },

      async listMine(query: MyPostsQuery = {}): Promise<PaginatedPostList> {
        await delay(latencyMs);
        const active = requireActiveUser();
        const users = store.getUsers();
        const q = query.q?.trim();
        const tag = query.tag?.trim().toLowerCase();
        const sort: PostSort = query.sort ?? "newest";
        const page = query.page ?? 1;

        let filtered = store
          .getPosts()
          .filter((p) => p.author_username === active.username);

        if (query.status) {
          filtered = filtered.filter((p) => p.status === query.status);
        }

        if (tag) {
          filtered = filtered.filter((p) =>
            p.tags.some((t) => t.toLowerCase() === tag),
          );
        }

        if (q) {
          filtered = filtered.filter((p) => computeRelevanceScore(p, q) > 0);
        }

        const sorted = sortPosts(filtered, sort, q);
        return paginatePosts(sorted, users, page, q, "/api/v1/posts/mine/");
      },

      async getBySlug(slug: string): Promise<PostDetail> {
        await delay(latencyMs);
        const users = store.getUsers();
        const posts = store.getPosts();
        const post = posts.find((p) => p.slug === slug);

        if (!post) {
          throw new ServiceError({
            status: 404,
            code: "not_found",
            message: "Article not found.",
            requestId: makeRequestId(),
          });
        }

        if (post.status === "draft") {
          const active = getActiveUser();
          if (!active || active.username !== post.author_username) {
            throw new ServiceError({
              status: 403,
              code: "forbidden",
              message: "You do not have permission to view this draft.",
              requestId: makeRequestId(),
            });
          }
        }

        return toPostDetail(post, users);
      },

      async create(payload: CreatePostPayload): Promise<PostDetail> {
        await delay(latencyMs);
        const active = requireActiveUser();
        const errors = validatePostFields(payload, true);
        if (Object.keys(errors).length > 0) {
          throw validationError(errors);
        }

        const posts = store.getPosts();
        const users = store.getUsers();
        const now = new Date().toISOString();
        const title = payload.title.trim();
        const content = payload.content ?? "";
        const tags = normalizeTags(payload.tags ?? []);

        const newPost: StoredMockPost = {
          id: `post_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          slug: generateUniqueSlug(title, posts),
          title,
          content,
          excerpt: createExcerpt(content),
          status: "draft",
          tags,
          author_username: active.username,
          reading_time_minutes: computeReadingTime(content),
          created_at: now,
          updated_at: now,
          published_at: null,
        };

        store.savePosts([newPost, ...posts]);
        return toPostDetail(newPost, users);
      },

      async update(
        slug: string,
        payload: UpdatePostPayload,
      ): Promise<PostDetail> {
        await delay(latencyMs);
        const active = requireActiveUser();
        const posts = store.getPosts();
        const users = store.getUsers();
        const existing = posts.find((p) => p.slug === slug);

        if (!existing) {
          throw new ServiceError({
            status: 404,
            code: "not_found",
            message: "Article not found.",
            requestId: makeRequestId(),
          });
        }

        if (existing.author_username !== active.username) {
          throw new ServiceError({
            status: 403,
            code: "forbidden",
            message: "Only the author can edit this article.",
            requestId: makeRequestId(),
          });
        }

        const errors = validatePostFields(payload, false);
        const nextContent =
          payload.content !== undefined ? payload.content : existing.content;
        if (existing.status === "published" && !nextContent.trim()) {
          errors.content = ["Published articles cannot have blank content."];
        }
        if (Object.keys(errors).length > 0) {
          throw validationError(errors);
        }

        // Slug remains stable across title edits!
        const updated: StoredMockPost = {
          ...existing,
          title:
            payload.title !== undefined ? payload.title.trim() : existing.title,
          content: nextContent,
          tags:
            payload.tags !== undefined
              ? normalizeTags(payload.tags)
              : existing.tags,
          excerpt: createExcerpt(nextContent),
          reading_time_minutes: computeReadingTime(nextContent),
          updated_at: new Date().toISOString(),
        };

        store.savePosts(posts.map((p) => (p.slug === slug ? updated : p)));
        return toPostDetail(updated, users);
      },

      async delete(slug: string): Promise<void> {
        await delay(latencyMs);
        const active = requireActiveUser();
        const posts = store.getPosts();
        const existing = posts.find((p) => p.slug === slug);

        if (!existing) {
          throw new ServiceError({
            status: 404,
            code: "not_found",
            message: "Article not found.",
            requestId: makeRequestId(),
          });
        }

        if (existing.author_username !== active.username) {
          throw new ServiceError({
            status: 403,
            code: "forbidden",
            message: "Only the author can delete this article.",
            requestId: makeRequestId(),
          });
        }

        store.savePosts(posts.filter((p) => p.slug !== slug));
      },

      async publish(slug: string): Promise<PostDetail> {
        await delay(latencyMs);
        const active = requireActiveUser();
        const posts = store.getPosts();
        const users = store.getUsers();
        const existing = posts.find((p) => p.slug === slug);

        if (!existing) {
          throw new ServiceError({
            status: 404,
            code: "not_found",
            message: "Article not found.",
            requestId: makeRequestId(),
          });
        }

        if (existing.author_username !== active.username) {
          throw new ServiceError({
            status: 403,
            code: "forbidden",
            message: "Only the author can publish this article.",
            requestId: makeRequestId(),
          });
        }

        if (!existing.content.trim()) {
          throw validationError(
            { content: ["Article content cannot be empty when publishing."] },
            "Add article content before publishing.",
          );
        }

        const now = new Date().toISOString();
        const updated: StoredMockPost = {
          ...existing,
          status: "published",
          published_at: existing.published_at ?? now,
          updated_at: now,
        };

        store.savePosts(posts.map((p) => (p.slug === slug ? updated : p)));
        return toPostDetail(updated, users);
      },

      async unpublish(slug: string): Promise<PostDetail> {
        await delay(latencyMs);
        const active = requireActiveUser();
        const posts = store.getPosts();
        const users = store.getUsers();
        const existing = posts.find((p) => p.slug === slug);

        if (!existing) {
          throw new ServiceError({
            status: 404,
            code: "not_found",
            message: "Article not found.",
            requestId: makeRequestId(),
          });
        }

        if (existing.author_username !== active.username) {
          throw new ServiceError({
            status: 403,
            code: "forbidden",
            message: "Only the author can unpublish this article.",
            requestId: makeRequestId(),
          });
        }

        const updated: StoredMockPost = {
          ...existing,
          status: "draft",
          updated_at: new Date().toISOString(),
        };

        store.savePosts(posts.map((p) => (p.slug === slug ? updated : p)));
        return toPostDetail(updated, users);
      },
    },

    tags: {
      async list(): Promise<TagListResponse> {
        await delay(Math.min(latencyMs, 80));
        const counts = new Map<string, number>();
        for (const post of store.getPosts()) {
          if (post.status !== "published") continue;
          for (const tag of post.tags) {
            counts.set(tag, (counts.get(tag) ?? 0) + 1);
          }
        }
        const results = Array.from(counts.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
        return { results };
      },
    },

    demoAccounts: SYNTHETIC_DEMO_CREDENTIALS,

    resetDemoData() {
      store.reset();
    },
  };
}
