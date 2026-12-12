import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createHttpServices } from "@/services/http/httpServices";
import { HttpClient, readCookie } from "@/services/http/httpClient";
import { createMockServices } from "@/services/mock/mockServices";
import type { BlogServices } from "@/services/contracts";

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  document.cookie = "csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
});
afterAll(() => server.close());

describe("HTTP services adapter (MSW)", () => {
  it("fetches CSRF token before unsafe requests and sends X-CSRFToken header", async () => {
    let csrfFetched = false;
    let receivedCsrfHeader: string | null = null;
    let receivedBody: unknown = null;

    server.use(
      http.get("/api/v1/auth/csrf/", () => {
        csrfFetched = true;
        return HttpResponse.json({ csrfToken: "test-csrf-token-123" });
      }),
      http.post("/api/v1/posts/", async ({ request }) => {
        receivedCsrfHeader = request.headers.get("X-CSRFToken");
        receivedBody = await request.json();
        return HttpResponse.json(
          {
            id: "post_http_1",
            slug: "hello-drf",
            title: "Hello DRF",
            content: "Body",
            excerpt: "Body",
            status: "draft",
            tags: ["api"],
            author: { username: "elena_vance", display_name: "Elena Vance" },
            reading_time_minutes: 1,
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-01T00:00:00Z",
            published_at: null,
          },
          { status: 201 },
        );
      }),
    );

    const svc = createHttpServices();
    const created = await svc.posts.create({
      title: "Hello DRF",
      content: "Body",
      tags: ["api"],
    });

    expect(csrfFetched).toBe(true);
    expect(receivedCsrfHeader).toBe("test-csrf-token-123");
    expect(receivedBody).toEqual({
      title: "Hello DRF",
      content: "Body",
      tags: ["api"],
    });
    expect(created.slug).toBe("hello-drf");
  });

  it("handles 401 and 403 on /auth/me/ as unauthenticated null user", async () => {
    const svc = createHttpServices();

    server.use(
      http.get("/api/v1/auth/me/", () =>
        HttpResponse.json(
          { code: "not_authenticated", message: "Not logged in" },
          { status: 401 },
        ),
      ),
    );
    expect(await svc.auth.getCurrentUser()).toBeNull();

    server.use(
      http.get("/api/v1/auth/me/", () =>
        HttpResponse.json(
          { code: "forbidden", message: "DRF SessionAuthentication 403" },
          { status: 403 },
        ),
      ),
    );
    expect(await svc.auth.getCurrentUser()).toBeNull();
  });

  it("normalizes 400 field_errors, 404, 429 rate limit, 500 server error, and network failures", async () => {
    document.cookie = "csrftoken=cookie-csrf-xyz; path=/";
    const svc = createHttpServices();

    // 400 with field_errors
    server.use(
      http.post("/api/v1/posts/", () =>
        HttpResponse.json(
          {
            code: "validation_error",
            message: "Invalid fields",
            field_errors: { title: ["Title is required."] },
            request_id: "req_400",
          },
          { status: 400 },
        ),
      ),
    );
    await expect(svc.posts.create({ title: "" })).rejects.toMatchObject({
      status: 400,
      code: "validation_error",
      fieldErrors: { title: ["Title is required."] },
      requestId: "req_400",
    });

    // 404
    server.use(
      http.get("/api/v1/posts/missing/", () =>
        HttpResponse.json(
          { code: "not_found", message: "Article not found." },
          { status: 404 },
        ),
      ),
    );
    await expect(svc.posts.getBySlug("missing")).rejects.toMatchObject({
      status: 404,
      code: "not_found",
    });

    // 429 rate limit
    server.use(
      http.post("/api/v1/auth/login/", () =>
        HttpResponse.json(
          { code: "rate_limited", message: "Slow down." },
          { status: 429 },
        ),
      ),
    );
    await expect(
      svc.auth.login({ username: "a", password: "b" }),
    ).rejects.toMatchObject({ status: 429, code: "rate_limited" });

    // 500 server error
    server.use(
      http.get("/api/v1/tags/", () =>
        HttpResponse.json(
          { code: "server_error", message: "Internal error" },
          { status: 500 },
        ),
      ),
    );
    await expect(svc.tags.list()).rejects.toMatchObject({
      status: 500,
      code: "server_error",
    });

    // Network error
    server.use(http.get("/api/v1/tags/", () => HttpResponse.error()));
    await expect(svc.tags.list()).rejects.toMatchObject({
      status: 0,
      code: "network_error",
    });
  });

  it("sends query parameters for listPublished and listMine and handles 204 delete/logout", async () => {
    document.cookie = "csrftoken=cookie-csrf-xyz; path=/";
    let capturedSearch = "";
    server.use(
      http.get("/api/v1/posts/", ({ request }) => {
        capturedSearch = new URL(request.url).search;
        return HttpResponse.json({
          count: 0,
          next: null,
          previous: null,
          results: [],
        });
      }),
      http.delete(
        "/api/v1/posts/old-post/",
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.post(
        "/api/v1/auth/logout/",
        () => new HttpResponse(null, { status: 204 }),
      ),
    );

    const svc = createHttpServices();
    await svc.posts.listPublished({
      q: "markdown",
      tag: "frontend",
      sort: "relevance",
      page: 2,
    });
    expect(capturedSearch).toBe(
      "?q=markdown&tag=frontend&sort=relevance&page=2",
    );

    await expect(svc.posts.delete("old-post")).resolves.toBeUndefined();
    await expect(svc.auth.logout()).resolves.toBeUndefined();
  });

  it("covers register, updateProfile, changePassword, author profile, listMine, update, publish, and unpublish endpoints", async () => {
    document.cookie = "csrftoken=cookie-csrf-xyz; path=/";
    const userPayload = {
      id: "u1",
      username: "ada",
      email: "ada@example.com",
      display_name: "Ada",
      bio: "Writer",
      created_at: "2026-01-01T00:00:00Z",
    };
    const postPayload = {
      id: "p1",
      slug: "post-1",
      title: "Post 1",
      content: "Body",
      excerpt: "Body",
      status: "published",
      tags: ["api"],
      author: { username: "ada", display_name: "Ada" },
      reading_time_minutes: 1,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      published_at: "2026-01-01T00:00:00Z",
    };

    server.use(
      http.post("/api/v1/auth/register/", () =>
        HttpResponse.json(userPayload, { status: 201 }),
      ),
      http.patch("/api/v1/auth/me/", () => HttpResponse.json(userPayload)),
      http.post("/api/v1/auth/password/change/", () =>
        HttpResponse.json({ message: "Password updated." }),
      ),
      http.get("/api/v1/authors/ada/", () =>
        HttpResponse.json({
          username: "ada",
          display_name: "Ada",
          bio: "Writer",
          published_count: 1,
          created_at: "2026-01-01T00:00:00Z",
        }),
      ),
      http.get("/api/v1/posts/mine/", () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [postPayload],
        }),
      ),
      http.patch("/api/v1/posts/post-1/", () => HttpResponse.json(postPayload)),
      http.post("/api/v1/posts/post-1/publish/", () =>
        HttpResponse.json(postPayload),
      ),
      http.post("/api/v1/posts/post-1/unpublish/", () =>
        HttpResponse.json({ ...postPayload, status: "draft" }),
      ),
    );

    const svc = createHttpServices();
    await svc.auth.ensureCsrf();
    expect(
      (
        await svc.auth.register({
          username: "ada",
          email: "ada@example.com",
          password: "Password123!",
          password_confirm: "Password123!",
        })
      ).username,
    ).toBe("ada");
    expect(
      (await svc.auth.updateProfile({ display_name: "Ada" })).display_name,
    ).toBe("Ada");
    expect(
      (
        await svc.auth.changePassword({
          current_password: "Password123!",
          new_password: "NewPassword123!",
          new_password_confirm: "NewPassword123!",
        })
      ).message,
    ).toBe("Password updated.");
    expect((await svc.authors.getProfile("ada")).published_count).toBe(1);
    expect((await svc.posts.listMine({ status: "published" })).count).toBe(1);
    expect((await svc.posts.update("post-1", { title: "Post 1" })).slug).toBe(
      "post-1",
    );
    expect((await svc.posts.publish("post-1")).status).toBe("published");
    expect((await svc.posts.unpublish("post-1")).status).toBe("draft");
  });
});

describe("HTTP client edge cases", () => {
  it("reads cookies, falls back to a CSRF response token, and returns null for invalid token JSON", async () => {
    document.cookie = "csrf-test=encoded%3Dvalue; path=/";
    expect(readCookie("csrf-test")).toBe("encoded=value");
    expect(readCookie("absent")).toBeNull();

    const client = new HttpClient();
    server.use(
      http.get("/api/v1/auth/csrf/", () =>
        HttpResponse.json({ csrfToken: "from-body" }),
      ),
    );
    expect(await client.ensureCsrf()).toBe("from-body");

    const invalidClient = new HttpClient();
    server.use(
      http.get("/api/v1/auth/csrf/", () => HttpResponse.text("not JSON")),
    );
    expect(await invalidClient.ensureCsrf()).toBeNull();
  });

  it("normalizes unexpected HTTP payloads and handles empty successful responses", async () => {
    const client = new HttpClient();
    server.use(
      http.get("/api/v1/empty/", () => new HttpResponse("", { status: 200 })),
      http.get(
        "/api/v1/no-content/",
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.get(
        "/api/v1/bad-json/",
        () => new HttpResponse("{broken", { status: 200 }),
      ),
      http.get("/api/v1/unknown-error/", () =>
        HttpResponse.json(
          {},
          { status: 418, headers: { "X-Request-ID": "req-teapot" } },
        ),
      ),
    );

    await expect(client.request("/empty/")).resolves.toBeUndefined();
    await expect(client.request("/no-content/")).resolves.toBeUndefined();
    await expect(client.request("/bad-json/")).rejects.toMatchObject({
      status: 200,
      code: "invalid_json",
    });
    await expect(client.request("/unknown-error/")).rejects.toMatchObject({
      status: 418,
      code: "http_error",
      message: "Request failed. Please try again.",
      requestId: "req-teapot",
    });
  });

  it("uses cookie CSRF and excludes empty query values from request URLs", async () => {
    document.cookie = "csrftoken=existing-cookie; path=/";
    let url = "";
    let csrf = "";
    server.use(
      http.post("/api/v1/submit/", ({ request }) => {
        url = new URL(request.url).href;
        csrf = request.headers.get("X-CSRFToken") ?? "";
        return HttpResponse.json({ ok: true });
      }),
    );
    const client = new HttpClient();
    await client.request("/submit/", {
      method: "POST",
      query: { included: "yes", empty: "", absent: undefined },
    });
    expect(url).toContain("included=yes");
    expect(url).not.toContain("empty=");
    expect(csrf).toBe("existing-cookie");
  });
});

describe("shared contract expectations across mock and HTTP adapters", () => {
  const setupAdapters = (): Array<{
    name: string;
    create: () => BlogServices;
  }> => [
    {
      name: "mock adapter",
      create: () => {
        window.localStorage.clear();
        return createMockServices({ latencyMs: 0 });
      },
    },
    {
      name: "http adapter (MSW)",
      create: () => {
        server.use(
          http.get("/api/v1/posts/", () =>
            HttpResponse.json({
              count: 1,
              next: null,
              previous: null,
              results: [
                {
                  id: "p1",
                  slug: "sample-post",
                  title: "Sample Post",
                  excerpt: "Sample excerpt",
                  status: "published",
                  tags: ["design"],
                  author: {
                    username: "elena_vance",
                    display_name: "Elena Vance",
                  },
                  reading_time_minutes: 2,
                  created_at: "2026-11-01T00:00:00Z",
                  updated_at: "2026-11-01T00:00:00Z",
                  published_at: "2026-11-01T00:00:00Z",
                },
              ],
            }),
          ),
          http.get("/api/v1/tags/", () =>
            HttpResponse.json({ results: [{ name: "design", count: 1 }] }),
          ),
        );
        return createHttpServices();
      },
    },
  ];

  for (const { name, create } of setupAdapters()) {
    it(`${name}: returns paginated published posts and tag list matching contract`, async () => {
      const svc = create();
      const list = await svc.posts.listPublished();
      expect(typeof list.count).toBe("number");
      expect(Array.isArray(list.results)).toBe(true);
      expect(list.results[0]).toMatchObject({
        slug: expect.any(String),
        title: expect.any(String),
        status: "published",
      });

      const tags = await svc.tags.list();
      expect(Array.isArray(tags.results)).toBe(true);
      expect(tags.results[0]).toMatchObject({
        name: expect.any(String),
        count: expect.any(Number),
      });
    });
  }
});
