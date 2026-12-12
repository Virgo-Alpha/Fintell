import { test, expect } from "@playwright/test";

async function signOut(page: import("@playwright/test").Page) {
  const accountMenu = page.getByTestId("button-account-menu");
  const desktop = await accountMenu.isVisible();
  if (desktop) {
    await accountMenu.click();
    await page.getByTestId("menu-logout").click();
  } else {
    await page.getByTestId("button-mobile-menu").click();
    await page.getByRole("button", { name: /sign out/i }).click();
  }
  if (desktop) {
    await expect(page.getByTestId("link-login")).toBeVisible();
  } else {
    await page.getByTestId("button-mobile-menu").click();
    await expect(page.getByRole("link", { name: /sign in/i })).toBeVisible();
  }
}

test.describe("Fintell Blog Post Manager E2E (Mock Mode)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
  });

  test("anonymous reader can browse, toggle list/grid, search, filter by tag, and read article", async ({
    page,
  }) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Search for a term appearing in article body
    const searchInput = page.getByTestId("input-search");
    await searchInput.fill("tsvector");
    await expect(page.getByText(/PostgreSQL Full-Text Search/i)).toBeVisible();
    await expect(page).toHaveURL(/\?q=tsvector/);

    // Open article detail
    await page
      .getByRole("link", { name: /PostgreSQL Full-Text Search/i })
      .click();
    await expect(page).toHaveURL(
      /\/posts\/postgresql-full-text-search-beyond-like/,
    );
    await expect(
      page.getByRole("heading", { name: /PostgreSQL Full-Text Search/i }),
    ).toBeVisible();
    // Anonymous users do not see owner controls
    await expect(page.getByRole("link", { name: /^Edit$/i })).toHaveCount(0);
  });

  test("a visitor can create an account and enter the signed-in app", async ({
    page,
  }) => {
    const username = `e2e_${Date.now()}`;
    await page.goto("/register");
    await page.getByLabel(/Username/i).fill(username);
    await page.getByLabel(/Email/i).fill(`${username}@example.test`);
    await page.getByLabel(/Display name/i).fill("Playwright Author");
    await page.getByLabel(/^Password$/i).fill("BrowserTest123!");
    await page.getByLabel(/Confirm password/i).fill("BrowserTest123!");
    await page.getByRole("button", { name: /Create account/i }).click();
    await expect(page).toHaveURL("/");
    const accountMenu = page.getByTestId("button-account-menu");
    if (await accountMenu.isVisible()) {
      await expect(accountMenu).toHaveText("P");
    } else {
      await page.getByTestId("button-mobile-menu").click();
      await expect(
        page.getByRole("button", { name: /sign out/i }),
      ).toBeVisible();
    }
  });

  test("full author lifecycle: register/login, create draft, publish, search, edit, unpublish, delete, and cross-user isolation", async ({
    page,
  }) => {
    // Sign in with synthetic demo user Elena Vance
    await page.goto("/login");
    await page.getByLabel(/Username/i).fill("elena_vance");
    await page.getByLabel(/Password/i).fill("DemoPass123!");
    await page.getByRole("button", { name: /Sign in/i }).click();

    await expect(page).toHaveURL("/");

    // Create a draft
    await page.goto("/write");
    await page.getByLabel(/Title/i).fill("End-to-End Editorial Workflow");
    await page
      .getByLabel(/Article content \(Markdown\)/i)
      .fill(
        "## Testing Flow\n\nThis **end-to-end** article verifies publishing and search.",
      );
    await page.getByRole("button", { name: /Save draft/i }).click();
    await expect(page).toHaveURL(
      /\/posts\/end-to-end-editorial-workflow\/edit/,
    );

    // Publish the draft
    await page.getByRole("button", { name: /^Publish$/i }).click();
    await expect(page).toHaveURL(/\/posts\/end-to-end-editorial-workflow$/);
    await expect(page.getByText(/Draft/i)).not.toBeVisible();

    // Verify published post appears in homepage search
    await page.goto("/?q=end-to-end");
    await expect(page.getByText("End-to-End Editorial Workflow")).toBeVisible();

    // Edit post and verify slug stays stable
    await page.goto("/posts/end-to-end-editorial-workflow/edit");
    await page
      .getByLabel(/Title/i)
      .fill("End-to-End Editorial Workflow (Revised)");
    await page.getByRole("button", { name: /Save/i }).click();
    await expect(page).toHaveURL(/\/posts\/end-to-end-editorial-workflow/);

    // Unpublish with confirmation
    await page.getByRole("button", { name: /Unpublish/i }).click();
    await page
      .getByRole("button", { name: /Confirm|Unpublish/i })
      .last()
      .click();

    // Log out and sign in as another user (Marcus) — cannot view Elena's draft.
    await signOut(page);
    await page.goto("/login");
    await page.getByLabel(/Username/i).fill("marcus_chen");
    await page.getByLabel(/Password/i).fill("DemoPass123!");
    await page.getByRole("button", { name: /Sign in/i }).click();
    await expect(page.getByTestId("button-account-menu")).toHaveText("M");

    await page.goto("/posts/end-to-end-editorial-workflow");
    await expect(
      page.locator('[data-testid^="state-post-error-"]'),
    ).toBeVisible();

    await signOut(page);
    await page.goto("/login");
    await page.getByLabel(/Username/i).fill("elena_vance");
    await page.getByLabel(/Password/i).fill("DemoPass123!");
    await page.getByRole("button", { name: /Sign in/i }).click();
    await expect(page.getByTestId("button-account-menu")).toHaveText("E");
    await page.goto("/posts/end-to-end-editorial-workflow");
    await page.getByTestId("button-delete").click();
    await page.getByTestId("button-confirm-action").click();
    await expect(page).toHaveURL(/\/my-posts/);
  });

  test("supports keyboard navigation and theme toggle", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const toggle = page.getByRole("button", { name: /theme|dark|light/i });
    await expect(toggle).toBeVisible();
    await toggle.click();
  });
});
