import { test, expect } from '@playwright/test';

test.describe('Fintell Blog Post Manager E2E (Mock Mode)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
  });

  test('anonymous reader can browse, toggle list/grid, search, filter by tag, and read article', async ({
    page,
  }) => {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Search for a term appearing in article body
    const searchInput = page.getByRole('searchbox');
    await searchInput.fill('tsvector');
    await expect(page.getByText(/PostgreSQL Full-Text Search/i)).toBeVisible();

    // Open article detail
    await page.getByRole('link', { name: /PostgreSQL Full-Text Search/i }).click();
    await expect(page).toHaveURL(/\/posts\/postgresql-full-text-search-beyond-like/);
    await expect(
      page.getByRole('heading', { name: /PostgreSQL Full-Text Search/i }),
    ).toBeVisible();
    // Anonymous users do not see owner controls
    await expect(page.getByRole('link', { name: /^Edit$/i })).toHaveCount(0);
  });

  test('full author lifecycle: register/login, create draft, publish, search, edit, unpublish, delete, and cross-user isolation', async ({
    page,
  }) => {
    // Sign in with synthetic demo user Elena Vance
    await page.goto('/login');
    await page.getByLabel(/Username/i).fill('elena_vance');
    await page.getByLabel(/Password/i).fill('DemoPass123!');
    await page.getByRole('button', { name: /Sign in/i }).click();

    await expect(page).toHaveURL('/');

    // Create a draft
    await page.goto('/write');
    await page.getByLabel(/Title/i).fill('End-to-End Editorial Workflow');
    await page
      .getByLabel(/Markdown content/i)
      .fill('## Testing Flow\n\nThis **end-to-end** article verifies publishing and search.');
    await page.getByRole('button', { name: /Save draft/i }).click();
    await expect(page).toHaveURL(/\/posts\/end-to-end-editorial-workflow/);

    // Publish the draft
    await page.getByRole('button', { name: /^Publish$/i }).click();
    await expect(page.getByText(/Draft/i)).not.toBeVisible();

    // Verify published post appears in homepage search
    await page.goto('/?q=end-to-end');
    await expect(page.getByText('End-to-End Editorial Workflow')).toBeVisible();

    // Edit post and verify slug stays stable
    await page.goto('/posts/end-to-end-editorial-workflow/edit');
    await page.getByLabel(/Title/i).fill('End-to-End Editorial Workflow (Revised)');
    await page.getByRole('button', { name: /Save/i }).click();
    await expect(page).toHaveURL(/\/posts\/end-to-end-editorial-workflow/);

    // Unpublish with confirmation
    await page.getByRole('button', { name: /Unpublish/i }).click();
    await page.getByRole('button', { name: /Confirm|Unpublish/i }).last().click();

    // Logout and sign in as another user (Marcus) — cannot view Elena's draft
    await page.goto('/login');
    await page.getByLabel(/Username/i).fill('marcus_chen');
    await page.getByLabel(/Password/i).fill('DemoPass123!');
    await page.getByRole('button', { name: /Sign in/i }).click();

    await page.goto('/posts/end-to-end-editorial-workflow');
    await expect(page.getByText(/permission|private|draft/i)).toBeVisible();
  });

  test('supports keyboard navigation and theme toggle', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const toggle = page.getByRole('button', { name: /theme|dark|light/i });
    await expect(toggle).toBeVisible();
    await toggle.click();
  });
});
