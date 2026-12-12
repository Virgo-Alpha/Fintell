import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

test.skip(
  !process.env.E2E_REAL_API,
  "Run only against the Compose HTTP-mode application.",
);

async function signOut(page: Page) {
  const accountMenu = page.getByTestId("button-account-menu");
  if (await accountMenu.isVisible()) {
    await accountMenu.click();
    await page.getByTestId("menu-logout").click();
    await expect(page.getByTestId("link-login")).toBeVisible();
  } else {
    await page.getByTestId("button-mobile-menu").click();
    await page.getByRole("button", { name: /sign out/i }).click();
    await page.getByTestId("button-mobile-menu").click();
    await expect(page.getByRole("link", { name: /sign in/i })).toBeVisible();
  }
}

test("demo-account shortcuts fill the sign-in form", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByTestId("demo-accounts")).toBeVisible();
  for (const username of ["elena_vance", "marcus_chen", "priya_nair"]) {
    await page.getByTestId(`button-fill-${username}`).click();
    await expect(page.getByLabel(/Username/i)).toHaveValue(username);
    await expect(page.getByLabel(/Password/i)).toHaveValue("DemoPass123!");
  }
});

test("seeded demo account can sign in and out", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByTestId("demo-accounts")).toBeVisible();
  await page.getByTestId("button-fill-elena_vance").click();
  await page.getByRole("button", { name: /Sign in/i }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("button-account-menu")).toHaveText("E");
  await signOut(page);
});

test("real backend account, post, search, ownership, validation, and logout workflow", async ({
  page,
}) => {
  const owner = `stack_owner_${randomUUID().slice(0, 8)}`;
  const other = owner + "_other";
  const title = `Real Backend Stack Article ${owner.slice(-8)}`;
  const slug = title.toLowerCase().replaceAll(" ", "-");
  await page.goto("/register");
  await page.getByLabel(/Username/i).fill(owner);
  await page.getByLabel(/Email/i).fill(owner + "@example.test");
  await page.getByLabel(/Display name/i).fill("Stack Test Author");
  await page.getByLabel(/^Password$/i).fill("BrowserTest123!");
  await page.getByLabel(/Confirm password/i).fill("BrowserTest123!");
  await page.getByRole("button", { name: /Create account/i }).click();
  await expect(page).toHaveURL("/");

  await signOut(page);
  await page.goto("/login");
  await page.getByLabel(/Username/i).fill(owner);
  await page.getByLabel(/Password/i).fill("BrowserTest123!");
  await page.getByRole("button", { name: /Sign in/i }).click();
  await expect(page).toHaveURL("/");

  await page.goto("/write");
  await page.getByLabel(/Title/i).fill("");
  await page
    .getByLabel(/Article content \(Markdown\)/i)
    .fill("Validation test body.");
  await page.getByRole("button", { name: /^Publish$/i }).click();
  await expect(page.getByTestId("text-editor-error")).toHaveText(
    "Please fix the highlighted fields before publishing.",
  );
  await expect(page.getByLabel(/Title/i)).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await page.getByLabel(/Title/i).fill(title);
  await page
    .getByLabel(/Article content \(Markdown\)/i)
    .fill(
      "A real PostgreSQL integration test article with searchable backend content.",
    );
  await page.getByRole("button", { name: /Save draft/i }).click();
  await expect(page).toHaveURL(`/posts/${slug}/edit`);
  await page.getByRole("button", { name: /^Publish$/i }).click();
  await expect(page).toHaveURL(`/posts/${slug}`);
  await page.goto("/?q=searchable");
  await expect(page.getByText(title)).toBeVisible();

  await page.goto(`/posts/${slug}/edit`);
  await page.getByLabel(/Title/i).fill(`${title} Revised`);
  await page.getByRole("button", { name: /Save/i }).click();
  await expect(page).toHaveURL(`/posts/${slug}/edit`);
  await page.getByRole("button", { name: /Unpublish/i }).click();
  await page
    .getByRole("button", { name: /Confirm|Unpublish/i })
    .last()
    .click();

  await signOut(page);
  await page.goto("/register");
  await page.getByLabel(/Username/i).fill(other);
  await page.getByLabel(/Email/i).fill(other + "@example.test");
  await page.getByLabel(/Display name/i).fill("Second Test Author");
  await page.getByLabel(/^Password$/i).fill("BrowserTest123!");
  await page.getByLabel(/Confirm password/i).fill("BrowserTest123!");
  await page.getByRole("button", { name: /Create account/i }).click();
  await expect(page).toHaveURL("/");
  await page.goto(`/posts/${slug}`);
  await expect(
    page.locator('[data-testid^="state-post-error-"]'),
  ).toBeVisible();

  await signOut(page);
  await page.goto("/login");
  await page.getByLabel(/Username/i).fill(owner);
  await page.getByLabel(/Password/i).fill("BrowserTest123!");
  await page.getByRole("button", { name: /Sign in/i }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/my-posts");
  await page.getByTestId(`button-delete-${slug}`).click();
  await page.getByTestId("button-confirm-action").click();
  await expect(page).toHaveURL(/\/my-posts/);

  await signOut(page);
});
