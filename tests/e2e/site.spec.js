const { test, expect } = require('@playwright/test');

test.describe('Public pages', () => {
  test('home page renders without page errors or broken HTML', async ({
    page,
  }) => {
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/');
    await expect(page).toHaveTitle(/RiiTag/i);
    await expect(
      page.getByRole('heading', { name: /Welcome to/i })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /Platforms Supported/i })
    ).toBeVisible();

    const tosLink = page.getByRole('link', { name: /Terms of Service/i });
    if ((await tosLink.count()) > 0) {
      await expect(tosLink.first()).toHaveAttribute('href', '/tos');
    }

    expect(pageErrors).toEqual([]);
  });

  test('leaderboard page renders and avoids search=null in URL', async ({
    page,
  }) => {
    await page.goto('/game-leaderboard');
    await expect(page).toHaveTitle(/Leaderboard/i);

    const searchInput = page.getByPlaceholder('Search for games...');
    await expect(searchInput).toBeVisible();

    await searchInput.fill('Mario');
    await page.getByRole('button', { name: 'Search' }).click();
    await page.waitForLoadState('networkidle');

    expect(page.url()).toContain('search=Mario');
    await expect(searchInput).toHaveValue('Mario');

    await searchInput.fill('');
    await page.getByRole('button', { name: 'Search' }).click();
    await page.waitForLoadState('networkidle');

    expect(page.url()).not.toContain('search=null');
  });

  for (const route of ['/about', '/privacy-policy', '/tos', '/credits', '/friends']) {
    test(`${route} loads with HTTP 200 and no page errors`, async ({ page }) => {
      const pageErrors = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));

      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      expect(pageErrors).toEqual([]);
    });
  }

  test('protected pages redirect unauthenticated visitors home', async ({
    page,
  }) => {
    for (const route of ['/account', '/admin', '/edit', '/mii']) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/$/);
    }
  });
});
