import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "@/App";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { PaginationControls } from "@/components/PaginationControls";
import { PostCard } from "@/components/PostCard";
import { FieldError } from "@/components/AuthLayout";
import { Toaster } from "@/components/ui/toaster";
import { ServiceError } from "@/services/contracts";
import { createMockServices } from "@/services/mock/mockServices";
import { renderWithProviders } from "@/test/test-utils";
import { useState } from "react";
import { useAuthorProfile } from "@/features/profile/hooks";

function ControlledEditor({ initial = "hello world" }: { initial?: string }) {
  const [val, setVal] = useState(initial);
  return <MarkdownEditor id="test-md" value={val} onChange={setVal} />;
}

function DisabledAuthorProfileProbe() {
  const query = useAuthorProfile(undefined);
  return (
    <output data-testid="disabled-profile-query">{query.fetchStatus}</output>
  );
}

describe("MarkdownEditor toolbar & additional page workflows", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("covers pagination boundary, gap, and page-selection states", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    const { rerender } = render(
      <PaginationControls
        page={6}
        totalPages={12}
        onPageChange={onPageChange}
      />,
    );
    expect(screen.getByTestId("button-page-prev")).toBeEnabled();
    expect(screen.getByTestId("button-page-next")).toBeEnabled();
    expect(screen.getAllByText("…")).toHaveLength(2);
    await user.click(screen.getByTestId("button-page-5"));
    expect(onPageChange).toHaveBeenCalledWith(5);

    rerender(
      <PaginationControls
        page={1}
        totalPages={12}
        onPageChange={onPageChange}
      />,
    );
    expect(screen.getByTestId("button-page-prev")).toBeDisabled();

    rerender(
      <PaginationControls
        page={12}
        totalPages={12}
        onPageChange={onPageChange}
      />,
    );
    expect(screen.getByTestId("button-page-prev")).toBeEnabled();
    expect(screen.getByTestId("button-page-next")).toBeDisabled();
    rerender(
      <PaginationControls
        page={1}
        totalPages={1}
        onPageChange={onPageChange}
      />,
    );
    expect(
      screen.queryByRole("navigation", { name: "Pagination" }),
    ).not.toBeInTheDocument();
  });

  it("renders compact grid cards without optional author, excerpt, tags, or search matches", async () => {
    const services = createMockServices({ latencyMs: 0 });
    const post = (await services.posts.listPublished()).results[0]!;
    renderWithProviders(
      <PostCard
        post={{
          ...post,
          excerpt: "",
          tags: [],
          title_matches: [],
          snippet: undefined,
        }}
        view="grid"
        searching
        hideAuthor
      />,
      { services },
    );
    expect(screen.getByTestId(`card-post-${post.slug}`)).toBeInTheDocument();
    expect(
      screen.queryByTestId(`link-author-${post.slug}`),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId(`text-excerpt-${post.slug}`),
    ).not.toBeInTheDocument();
  });

  it("only renders a field error when a message exists", () => {
    const { rerender } = render(<FieldError />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    rerender(<FieldError message="Title is required." id="title-error" />);
    expect(screen.getByRole("alert")).toHaveAttribute("id", "title-error");
    expect(screen.getByRole("alert")).toHaveTextContent("Title is required.");
  });

  it("keeps the author query disabled when there is no username", () => {
    renderWithProviders(<DisabledAuthorProfileProbe />);
    expect(screen.getByTestId("disabled-profile-query")).toHaveTextContent(
      "idle",
    );
  });

  it("renders author not-found, connection-error, and empty-profile states", async () => {
    const missingAuthor = createMockServices({ latencyMs: 0 });
    missingAuthor.authors.getProfile = async () => {
      throw new ServiceError({
        status: 404,
        code: "not_found",
        message: "Missing author.",
      });
    };
    const missingRender = renderWithProviders(<AppRoutes />, {
      initialEntries: ["/authors/unknown"],
      services: missingAuthor,
    });
    expect(
      await screen.findByText("No writer by that name."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /retry/i }),
    ).not.toBeInTheDocument();
    missingRender.unmount();

    const failedAuthor = createMockServices({ latencyMs: 0 });
    failedAuthor.authors.getProfile = async () => {
      throw new Error("Network unavailable.");
    };
    const failedRender = renderWithProviders(<AppRoutes />, {
      initialEntries: ["/authors/offline"],
      services: failedAuthor,
    });
    expect(
      await screen.findByText("Could not load this profile."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
    failedRender.unmount();

    const emptyAuthor = createMockServices({ latencyMs: 0 });
    const elena = await emptyAuthor.authors.getProfile("elena_vance");
    emptyAuthor.authors.getProfile = async () => ({
      ...elena,
      display_name: "",
      bio: "",
      published_count: 1,
    });
    emptyAuthor.posts.listPublished = async () => ({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/authors/elena_vance"],
      services: emptyAuthor,
    });
    expect(
      await screen.findByRole("heading", { name: "elena_vance" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 article")).toBeInTheDocument();
    expect(screen.getByTestId("state-author-empty")).toBeInTheDocument();
  });

  it("separates My Posts empty, filtered-empty, and recoverable error states", async () => {
    const user = userEvent.setup();
    const emptyServices = createMockServices({ latencyMs: 0 });
    await emptyServices.auth.login({
      username: "elena_vance",
      password: "DemoPass123!",
    });
    emptyServices.posts.listMine = async () => ({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    const emptyView = renderWithProviders(<AppRoutes />, {
      initialEntries: ["/my-posts"],
      services: emptyServices,
    });
    expect(await screen.findByTestId("state-empty")).toBeInTheDocument();
    emptyView.unmount();

    const filteredServices = createMockServices({ latencyMs: 0 });
    await filteredServices.auth.login({
      username: "elena_vance",
      password: "DemoPass123!",
    });
    filteredServices.posts.listMine = async () => ({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    const filteredView = renderWithProviders(<AppRoutes />, {
      initialEntries: ["/my-posts?q=missing"],
      services: filteredServices,
    });
    expect(await screen.findByTestId("state-no-results")).toBeInTheDocument();
    await user.click(screen.getByTestId("button-clear-filters"));
    expect(await screen.findByTestId("state-empty")).toBeInTheDocument();
    filteredView.unmount();

    const recoveringServices = createMockServices({ latencyMs: 0 });
    await recoveringServices.auth.login({
      username: "elena_vance",
      password: "DemoPass123!",
    });
    let failedOnce = false;
    recoveringServices.posts.listMine = async (_query) => {
      if (!failedOnce) {
        failedOnce = true;
        throw new Error("Temporary network failure.");
      }
      return { count: 0, next: null, previous: null, results: [] };
    };
    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/my-posts"],
      services: recoveringServices,
    });
    expect(await screen.findByTestId("state-error")).toBeInTheDocument();
    await user.click(screen.getByTestId("button-retry"));
    expect(await screen.findByTestId("state-empty")).toBeInTheDocument();
  });

  it("applies toolbar formatting actions (bold, italic, headings, quote, lists, link)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ControlledEditor initial="sample" />);
    const textarea = screen.getByRole("textbox") as HTMLTextAreaElement;

    for (const label of [
      "Bold",
      "Italic",
      "Heading 2",
      "Heading 3",
      "Blockquote",
      "Unordered List",
      "Ordered List",
      "Link",
    ]) {
      textarea.setSelectionRange(0, 6);
      await user.click(screen.getByRole("button", { name: label }));
    }

    expect(textarea.value.length).toBeGreaterThan(10);
  });

  it("registers a new account and updates profile & password in Settings, plus resets demo data", async () => {
    const user = userEvent.setup();
    const svc = createMockServices({ latencyMs: 0 });
    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/register"],
      services: svc,
    });

    await user.type(await screen.findByLabelText(/username/i), "grace_hopper");
    await user.type(screen.getByLabelText(/email/i), "grace@example.com");
    await user.type(screen.getByLabelText(/display name/i), "Grace Hopper");
    await user.type(screen.getByLabelText(/^password$/i), "CompilerPass1!");
    await user.type(
      screen.getByLabelText(/confirm password/i),
      "CompilerPass1!",
    );
    await user.click(screen.getByRole("button", { name: /create account/i }));

    // Redirected to homepage as authenticated user
    expect(
      await screen.findByText(
        "Designing Calm Reading Interfaces for Long-Form Thought",
      ),
    ).toBeInTheDocument();

    // Navigate to Settings
    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/settings"],
      services: svc,
    });

    const displayInput = await screen.findByLabelText(/display name/i);
    await user.clear(displayInput);
    await user.type(displayInput, "Rear Admiral Grace");
    const bioInput = screen.getByLabelText(/bio/i);
    await user.type(bioInput, "Pioneer of compilers.");
    await user.click(screen.getByRole("button", { name: /save profile/i }));

    await waitFor(() => {
      expect(
        screen.getByDisplayValue("Rear Admiral Grace"),
      ).toBeInTheDocument();
    });

    // Change password
    await user.type(
      screen.getByLabelText(/current password/i),
      "CompilerPass1!",
    );
    await user.type(
      screen.getByLabelText(/^new password$/i),
      "NewCompilerPass2!",
    );
    await user.type(
      screen.getByLabelText(/confirm new password/i),
      "NewCompilerPass2!",
    );
    await user.click(screen.getByTestId("button-change-password"));

    // Reset demo data via confirmation dialog
    await user.click(screen.getByTestId("button-reset-demo"));
    const confirmBtns = screen.getAllByRole("button", { name: /reset/i });
    await user.click(confirmBtns[confirmBtns.length - 1]!);
  });

  it("manages My Posts (status filter, publish draft, unpublish, delete with confirmation)", async () => {
    const user = userEvent.setup();
    const svc = createMockServices({ latencyMs: 0 });
    await svc.auth.login({
      username: "elena_vance",
      password: "DemoPass123!",
    });

    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/my-posts"],
      services: svc,
    });

    // Filter to drafts
    await user.click(await screen.findByTestId("tab-status-drafts"));
    expect(
      await screen.findByText(
        "Editorial Checklists for Distributed Engineering Teams",
      ),
    ).toBeInTheDocument();

    // Publish Elena's non-empty draft
    await user.click(
      screen.getByTestId(
        "button-publish-editorial-checklists-for-distributed-teams",
      ),
    );

    // Switch to Published tab and unpublish it
    await user.click(screen.getByTestId("tab-status-published"));
    const unpubBtn = await screen.findByTestId(
      "button-unpublish-editorial-checklists-for-distributed-teams",
    );
    await user.click(unpubBtn);
    const confirmUnpub = screen.getAllByRole("button", {
      name: /^unpublish$/i,
    });
    await user.click(confirmUnpub[confirmUnpub.length - 1]!);

    // Switch back to All and delete a post
    await user.click(screen.getByTestId("tab-status-all"));
    const delBtn = await screen.findByTestId(
      "button-delete-notes-on-serif-pairing-2027",
    );
    await user.click(delBtn);
    const confirmDel = screen.getAllByRole("button", { name: /^delete$/i });
    await user.click(confirmDel[confirmDel.length - 1]!);

    await waitFor(() => {
      expect(
        screen.queryByTestId("row-post-notes-on-serif-pairing-2027"),
      ).not.toBeInTheDocument();
    });
  });

  it("handles private draft 403 and missing post 404 on PostDetailPage", async () => {
    const privateView = renderWithProviders(<AppRoutes />, {
      initialEntries: ["/posts/editorial-checklists-for-distributed-teams"],
    });
    expect(
      await screen.findByText(/private|permission|forbidden/i),
    ).toBeInTheDocument();
    privateView.unmount();

    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/posts/nonexistent-slug-xyz"],
    });
    expect(await screen.findByText(/404|not found/i)).toBeInTheDocument();
  });

  it("recovers from a transient post-detail request failure", async () => {
    const user = userEvent.setup();
    const services = createMockServices({ latencyMs: 0 });
    const getBySlug = services.posts.getBySlug;
    let failOnce = true;
    services.posts.getBySlug = async (slug) => {
      if (failOnce) {
        failOnce = false;
        throw new Error("Temporary network failure.");
      }
      return getBySlug(slug);
    };
    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/posts/designing-calm-reading-interfaces"],
      services,
    });
    expect(
      await screen.findByTestId("state-post-error-network"),
    ).toBeInTheDocument();
    await user.click(screen.getByTestId("button-retry"));
    expect(await screen.findByTestId("text-post-title")).toHaveTextContent(
      "Designing Calm Reading Interfaces",
    );
  });

  it("shows mutation failures when publishing, unpublishing, and deleting a post", async () => {
    const user = userEvent.setup();
    const services = createMockServices({ latencyMs: 0 });
    await services.auth.login({
      username: "elena_vance",
      password: "DemoPass123!",
    });
    services.posts.publish = async () => {
      throw new Error("Publish unavailable.");
    };
    services.posts.unpublish = async () => {
      throw new Error("Unpublish unavailable.");
    };
    services.posts.delete = async () => {
      throw new Error("Delete unavailable.");
    };

    const draftView = renderWithProviders(
      <>
        <AppRoutes />
        <Toaster />
      </>,
      {
        initialEntries: ["/posts/editorial-checklists-for-distributed-teams"],
        services,
      },
    );
    await user.click(await screen.findByTestId("button-publish"));
    expect(await screen.findByText("Publish failed")).toBeInTheDocument();
    draftView.unmount();

    const publishedView = renderWithProviders(
      <>
        <AppRoutes />
        <Toaster />
      </>,
      {
        initialEntries: ["/posts/designing-calm-reading-interfaces"],
        services,
      },
    );
    await user.click(await screen.findByTestId("button-unpublish"));
    await user.click(screen.getByTestId("button-confirm-action"));
    expect(await screen.findByText("Unpublish failed")).toBeInTheDocument();
    await user.click(screen.getByTestId("button-confirm-cancel"));
    await user.click(screen.getByTestId("button-delete"));
    await user.click(screen.getByTestId("button-confirm-action"));
    expect(await screen.findByText("Delete failed")).toBeInTheDocument();
    publishedView.unmount();
  });

  it("covers editing an existing post with tags, unsaved cancel confirmation, and owner delete on PostDetailPage", async () => {
    const user = userEvent.setup();
    const svc = createMockServices({ latencyMs: 0 });
    await svc.auth.login({
      username: "elena_vance",
      password: "DemoPass123!",
    });

    // Open editor for Elena's published post
    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/posts/designing-calm-reading-interfaces/edit"],
      services: svc,
    });

    const titleInput = await screen.findByTestId("input-title");
    await user.type(titleInput, " (Updated)");

    // Add and remove a tag
    const tagInput = screen.getByTestId("input-tags");
    await user.type(tagInput, "craft{Enter}");
    expect(screen.getByTestId("chip-tag-craft")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove tag craft" }));
    expect(screen.queryByTestId("chip-tag-craft")).not.toBeInTheDocument();

    // Ordinary shell navigation is blocked while edits are unsaved.
    await user.click(screen.getByTestId("link-home"));
    expect(
      await screen.findByText("Discard unsaved changes?"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /keep editing/i }));
    expect(screen.getByTestId("input-title")).toBeInTheDocument();

    // The editor Cancel action uses the same confirmation behavior.
    await user.click(screen.getByTestId("button-cancel"));
    await user.click(screen.getByRole("button", { name: /keep editing/i }));
    await user.click(screen.getByTestId("button-save"));

    // Unpublish from editor
    await user.click(screen.getByTestId("button-unpublish"));
    const confirmUnpub = screen.getAllByRole("button", {
      name: /^unpublish$/i,
    });
    await user.click(confirmUnpub[confirmUnpub.length - 1]!);

    // Visit PostDetailPage as owner and delete with confirmation
    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/posts/designing-calm-reading-interfaces"],
      services: svc,
    });
    const delBtn = await screen.findByRole("button", { name: /^delete$/i });
    await user.click(delBtn);
    const confirmDel = screen.getAllByRole("button", { name: /^delete$/i });
    await user.click(confirmDel[confirmDel.length - 1]!);
  });

  it("covers AppShell search submission, mobile menu toggle, and HomePage tag filtering", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, { initialEntries: ["/"] });

    // Click a tag in the sidebar
    const tagBtn = await screen.findByTestId("button-tag-frontend");
    await user.click(tagBtn);
    expect(await screen.findByTestId("chip-tag")).toBeInTheDocument();
    await user.click(screen.getByTestId("chip-tag"));

    // Toggle mobile menu
    await user.click(screen.getByTestId("button-mobile-menu"));
    expect(document.getElementById("mobile-nav")).toBeInTheDocument();

    // Submit shell search
    const shellSearch = screen.getByTestId("input-shell-search");
    await user.type(shellSearch, "markdown{Enter}");
    expect(await screen.findByTestId("text-result-count")).toBeInTheDocument();
  });
});
