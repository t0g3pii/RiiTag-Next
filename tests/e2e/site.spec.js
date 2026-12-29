const { test, expect } = require('@playwright/test');

test.describe('Public pages and navigation', () => {
  test('home page renders main content and links', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    const response = await page.goto('/');
    expect(response.status()).toBe(200);
    await expect(page.locator('h1')).toContainText('RiiTag');
    await expect(page.locator('a[href="/privacy-policy"]').first()).toBeVisible();
    await expect(page.locator('a[href="/tos"]').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('static info pages load cleanly', async ({ page }) => {
    for (const route of ['/about', '/credits', '/privacy-policy', '/tos', '/friends']) {
      const response = await page.goto(route);
      expect(response.status(), route).toBe(200);
      await expect(page.locator('h1').first()).toBeVisible();
    }
  });

  test('leaderboard page handles empty and missing search without null param', async ({
    page,
  }) => {
    const response = await page.goto('/game-leaderboard?page=1');
    expect(response.status()).toBe(200);
    await expect(
      page.getByPlaceholder('Search for games...')
    ).toBeVisible();
    expect(page.url()).not.toContain('search=null');
  });

  test('unknown route renders 404', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response.status()).toBe(404);
  });
});
