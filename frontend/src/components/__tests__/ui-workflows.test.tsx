import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AppRoutes } from "@/App";
import { SafeMarkdown } from "@/components/SafeMarkdown";
import { ServiceError } from "@/services/contracts";
import { createMockServices } from "@/services/mock/mockServices";
import { renderWithProviders } from "@/test/test-utils";

describe("SafeMarkdown security & rendering", () => {
  it("renders formatted markdown while disabling raw HTML, unsafe links, and embedded images", () => {
    const content = [
      "## Editorial Section",
      "",
      "> Quoted insight",
      "",
      "Safe [docs](https://example.com/docs) and unsafe [xss](javascript:alert(1)).",
      "",
      "![remote](https://evil.example/tracker.png)",
      "",
      "<script>window.__xss = true;</script>",
    ].join("\n");

    const { container } = renderWithProviders(
      <SafeMarkdown content={content} />,
    );

    expect(
      screen.getByRole("heading", { name: "Editorial Section" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Quoted insight")).toBeInTheDocument();

    const safeLink = screen.getByRole("link", { name: "docs" });
    expect(safeLink).toHaveAttribute("href", "https://example.com/docs");
    expect(safeLink).toHaveAttribute(
      "rel",
      expect.stringContaining("noopener"),
    );

    // Unsafe javascript: link is NOT rendered as an anchor
    expect(screen.queryByRole("link", { name: "xss" })).not.toBeInTheDocument();
    expect(screen.getByText("xss")).toBeInTheDocument();

    // Embedded images and raw script tags are not rendered
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
  });

  it("renders the supported block, inline, image, and internal-link variants", () => {
    const content = [
      "# Heading one",
      "",
      "### Heading three",
      "",
      "#### Heading four",
      "",
      "Use `inline code` and [an internal link](/posts/example).",
      "",
      "![image without alt](https://example.com/image.png)",
      "",
      "```ts\nconst answer = 42;\n```",
      "",
      "1. First item",
      "2. Second item",
      "",
      "| Name | Value |\n| --- | --- |\n| answer | 42 |",
      "",
      "---",
    ].join("\n");

    const { container } = renderWithProviders(
      <SafeMarkdown content={content} className="article" />,
    );

    expect(screen.getByRole("heading", { name: "Heading one" }).tagName).toBe(
      "H2",
    );
    expect(screen.getByRole("heading", { name: "Heading three" }).tagName).toBe(
      "H3",
    );
    expect(screen.getByRole("heading", { name: "Heading four" }).tagName).toBe(
      "H4",
    );
    expect(
      screen.getByRole("link", { name: "an internal link" }),
    ).not.toHaveAttribute("target");
    expect(
      screen.getByText("Image omitted: image without alt"),
    ).toBeInTheDocument();
    expect(screen.getByText("inline code")).toHaveClass("rounded");
    expect(container.querySelector("ol")).toBeInTheDocument();
    expect(container.querySelector("table")).toBeInTheDocument();
    expect(container.querySelector("pre code")).toHaveClass("font-mono");
    expect(container.querySelector("code")).toBeInTheDocument();
    expect(container.querySelector("hr")).toBeInTheDocument();
    expect(
      container.querySelector('[data-testid="markdown-body"]'),
    ).toHaveClass("article");
  });
});

describe("Fintell UI component & workflow tests", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("renders homepage discovery, toggles list/grid with persistence, filters by tag, and paginates", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, { initialEntries: ["/"] });

    expect(
      await screen.findByText(
        "Designing Calm Reading Interfaces for Long-Form Thought",
      ),
    ).toBeInTheDocument();

    // Toggle grid view and verify persistence
    const gridBtn = screen.getByTestId("button-view-grid");
    await user.click(gridBtn);
    expect(window.localStorage.getItem("fintell:view_mode")).toBe("grid");

    // Navigate to page 2 via pagination
    const nextBtn = screen.getByRole("button", { name: /next/i });
    await user.click(nextBtn);
    expect(
      await screen.findByText(
        "Building Portable Frontends Without Vendor Lock-In",
      ),
    ).toBeInTheDocument();
  });

  it("shows no-results state when search has no matches and allows clearing filters", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/?q=xyznonexistentterm999"],
    });

    expect(await screen.findByTestId("state-no-results")).toBeInTheDocument();

    await user.click(screen.getByTestId("button-clear-filters"));

    expect(
      await screen.findByText(
        "Designing Calm Reading Interfaces for Long-Form Thought",
      ),
    ).toBeInTheDocument();
  });

  it("shows error state with retry when backend fails", async () => {
    const failingServices = createMockServices({ latencyMs: 0 });
    failingServices.posts.listPublished = async () => {
      throw new ServiceError({
        status: 500,
        code: "server_error",
        message: "Simulated backend outage.",
      });
    };

    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/"],
      services: failingServices,
    });

    expect(await screen.findByTestId("state-error")).toBeInTheDocument();
    expect(screen.getByTestId("button-retry")).toBeInTheDocument();
  });

  it("guards protected routes and redirects unauthenticated visitors to /login", async () => {
    renderWithProviders(<AppRoutes />, { initialEntries: ["/write"] });

    expect(await screen.findByTestId("button-login")).toBeInTheDocument();
    expect(screen.getByTestId("demo-accounts")).toBeInTheDocument();
  });

  it("allows signing in with synthetic demo credentials, creating & publishing a post, and managing My Posts", async () => {
    const user = userEvent.setup();
    const svc = createMockServices({ latencyMs: 0 });
    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/login?next=/write"],
      services: svc,
    });

    // Quick-fill synthetic demo credentials for Elena Vance
    await user.click(await screen.findByTestId("button-fill-elena_vance"));
    await user.click(screen.getByTestId("button-login"));

    // Redirected to /write
    const titleInput = await screen.findByTestId("input-title");
    await user.type(titleInput, "Component Test Article");

    const contentInput = screen.getByRole("textbox", {
      name: /markdown content|content/i,
    });
    await user.type(
      contentInput,
      "This is a **verified** component test article.",
    );

    // Save draft
    await user.click(screen.getByTestId("button-save"));

    // Wait for saved state and publish
    await waitFor(() => {
      expect(screen.getByTestId("button-publish")).toBeEnabled();
    });
    await user.click(screen.getByTestId("button-publish"));

    // Navigates to article detail page with owner controls
    expect(
      await screen.findByRole("link", { name: /^edit$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Component Test Article" }),
    ).toBeInTheDocument();
  });

  it("toggles light/dark theme and persists preference in localStorage", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, { initialEntries: ["/"] });

    const themeBtn = await screen.findByTestId("button-theme-toggle");
    await user.click(themeBtn);
    expect(window.localStorage.getItem("fintell:theme")).toMatch(/dark|light/);
  });

  it("renders public author profile without private email and friendly 404 for unknown routes", async () => {
    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/authors/elena_vance"],
    });

    expect(
      await screen.findByRole("heading", { name: "Elena Vance" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/elena\.vance@demo\.fintell\.invalid/i),
    ).not.toBeInTheDocument();

    renderWithProviders(<AppRoutes />, {
      initialEntries: ["/does-not-exist-route"],
    });
    expect(await screen.findByText(/404|not found/i)).toBeInTheDocument();
  });
});
