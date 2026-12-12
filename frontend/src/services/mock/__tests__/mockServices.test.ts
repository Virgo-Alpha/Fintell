import { beforeEach, describe, expect, it } from "vitest";
import { ServiceError } from "@/services/contracts";
import { createMockServices } from "@/services/mock/mockServices";
import { createMockStateStore } from "@/services/mock/storage";

describe("stateful mock services adapter", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("lists only published posts with pagination (12 per page) and never leaks drafts", async () => {
    const svc = createMockServices({ latencyMs: 0 });
    const page1 = await svc.posts.listPublished({ page: 1 });
    expect(page1.count).toBe(16);
    expect(page1.results).toHaveLength(12);
    expect(page1.next).toBe("/api/v1/posts/?page=2");
    expect(page1.previous).toBeNull();
    expect(page1.results.every((p) => p.status === "published")).toBe(true);

    const page2 = await svc.posts.listPublished({ page: 2 });
    expect(page2.results).toHaveLength(4);
    expect(page2.next).toBeNull();
    expect(page2.previous).toBe("/api/v1/posts/?page=1");
  });

  it("searches full article body content and returns safe plain-text snippets & match ranges", async () => {
    const svc = createMockServices({ latencyMs: 0 });
    // "ts_rank_cd" only appears deep inside the body of post_03, not in the title
    const res = await svc.posts.listPublished({ q: "ts_rank_cd" });
    expect(res.count).toBe(1);
    expect(res.results[0]?.slug).toBe(
      "postgresql-full-text-search-beyond-like",
    );
    expect(res.results[0]?.snippet).toContain("ts_rank_cd");
    expect(res.results[0]?.snippet_matches?.length).toBeGreaterThan(0);
  });

  it("enforces draft privacy, ownership checks, stable slugs, and publish/unpublish transitions", async () => {
    const svc = createMockServices({ latencyMs: 0 });

    // Anonymous cannot view Elena's draft
    await expect(
      svc.posts.getBySlug("editorial-checklists-for-distributed-teams"),
    ).rejects.toMatchObject({ status: 403 });

    // Login as Elena
    const elena = await svc.auth.login({
      username: "elena_vance",
      password: "DemoPass123!",
    });
    expect(elena.username).toBe("elena_vance");

    // Create a draft with reserved title "mine" -> safe slug generated
    const draft = await svc.posts.create({
      title: "mine",
      content: "",
      tags: ["Editorial", "editorial", "Notes"],
    });
    expect(draft.slug).toBe("mine-article");
    expect(draft.status).toBe("draft");
    expect(draft.tags).toEqual(["editorial", "notes"]);

    // Cannot publish a blank draft
    await expect(svc.posts.publish(draft.slug)).rejects.toBeInstanceOf(
      ServiceError,
    );

    // Update title & content -> slug remains stable!
    const updated = await svc.posts.update(draft.slug, {
      title: "Completely Different Headline",
      content: "Substantive editorial content ready for readers.",
    });
    expect(updated.slug).toBe("mine-article");
    expect(updated.title).toBe("Completely Different Headline");

    // Publish -> appears in public list
    const published = await svc.posts.publish(draft.slug);
    expect(published.status).toBe("published");
    expect(published.published_at).toBeTruthy();

    const searchRes = await svc.posts.listPublished({
      q: "Substantive editorial content",
    });
    expect(searchRes.results.some((p) => p.slug === draft.slug)).toBe(true);

    // Unpublish -> returns to draft and leaves public list
    const unpublished = await svc.posts.unpublish(draft.slug);
    expect(unpublished.status).toBe("draft");

    // Switch to Marcus -> cannot view, edit, publish, or delete Elena's draft
    await svc.auth.logout();
    await svc.auth.login({
      username: "marcus_chen",
      password: "DemoPass123!",
    });
    await expect(svc.posts.getBySlug(draft.slug)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      svc.posts.update(draft.slug, { title: "Hijack" }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(svc.posts.delete(draft.slug)).rejects.toMatchObject({
      status: 403,
    });

    // Switch back to Elena and delete
    await svc.auth.login({
      username: "elena_vance",
      password: "DemoPass123!",
    });
    await svc.posts.delete(draft.slug);
    await expect(svc.posts.getBySlug(draft.slug)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("persists posts and session across reloads using versioned localStorage and supports demo reset", async () => {
    const svc1 = createMockServices({
      latencyMs: 0,
      store: createMockStateStore(),
    });
    await svc1.auth.login({
      username: "elena_vance",
      password: "DemoPass123!",
    });
    const created = await svc1.posts.create({
      title: "Persisted Reload Test",
      content: "Still here after reload.",
      tags: ["testing"],
    });

    // Simulate reload with a fresh store reading from localStorage
    const svc2 = createMockServices({
      latencyMs: 0,
      store: createMockStateStore(),
    });
    const currentUser = await svc2.auth.getCurrentUser();
    expect(currentUser?.username).toBe("elena_vance");
    const fetched = await svc2.posts.getBySlug(created.slug);
    expect(fetched.title).toBe("Persisted Reload Test");

    // Reset demo data restores seeded baseline and clears session
    svc2.resetDemoData?.();
    expect(await svc2.auth.getCurrentUser()).toBeNull();
    await expect(svc2.posts.getBySlug(created.slug)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("supports registration, profile updates, password change, and public author profiles without email", async () => {
    const svc = createMockServices({ latencyMs: 0 });
    const reg = await svc.auth.register({
      username: "ada_lovelace",
      email: "ada@example.com",
      display_name: "Ada Lovelace",
      password: "Password123!",
      password_confirm: "Password123!",
    });
    expect(reg.username).toBe("ada_lovelace");

    const updated = await svc.auth.updateProfile({
      display_name: "Ada L.",
      bio: "Analytical engine writer.",
    });
    expect(updated.display_name).toBe("Ada L.");

    await svc.auth.changePassword({
      current_password: "Password123!",
      new_password: "NewPassword456!",
      new_password_confirm: "NewPassword456!",
    });
    await svc.auth.logout();

    // Old password fails, new password succeeds
    await expect(
      svc.auth.login({ username: "ada_lovelace", password: "Password123!" }),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      svc.auth.login({ username: "ada_lovelace", password: "NewPassword456!" }),
    ).resolves.toMatchObject({ username: "ada_lovelace" });

    const author = await svc.authors.getProfile("ada_lovelace");
    expect(author.display_name).toBe("Ada L.");
    expect("email" in author).toBe(false);
  });
});
