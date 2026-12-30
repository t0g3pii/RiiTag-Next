const { test, expect } = require('@playwright/test');

test.describe('Security headers and API guards', () => {
  test('sets baseline security headers on pages', async ({ request }) => {
    const response = await request.get('/');
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    expect(response.headers()['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers()['referrer-policy']).toBe(
      'strict-origin-when-cross-origin'
    );
  });

  test('rejects invalid CMOC entry numbers (non-numeric / traversal)', async ({
    request,
  }) => {
    for (const bad of ['abcdefghijkl', '12345', '..%2F..%2Fetc', '1234-5678-abcd']) {
      const response = await request.get(`/api/cmoc/${bad}`);
      expect([400, 404]).toContain(response.status());
      if (bad === 'abcdefghijkl' || bad === '12345' || bad === '1234-5678-abcd') {
        expect(response.status()).toBe(400);
      }
    }
  });

  test('rejects invalid cover titleIDs and consoles', async ({ request }) => {
    const badIds = ['abc', '..%2F..%2Fetc', 'RSBP01;ls', 'INVALID_ID_HERE!'];
    for (const bad of badIds) {
      const response = await request.get(`/api/cover/wii/${bad}`);
      expect([400, 404]).toContain(response.status());
    }
    const badConsole = await request.get('/api/cover/invalid/RSBP01');
    expect(badConsole.status()).toBe(400);
  });

  test('returns valid 404 PNG for unknown user tag (not 500 ENOENT)', async ({
    request,
  }) => {
    const response = await request.get('/api/riitag/__nonexistent_user_check__');
    expect(response.status()).toBe(404);
    expect(response.headers()['content-type']).toBe('image/png');
    const body = await response.body();
    expect(body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
  });

  test('rejects invalid Wii game IDs', async ({ request }) => {
    const response = await request.get('/api/update-tag/wii?key=invalid&game=../../');
    expect(response.status()).toBe(400);
  });

  test('rejects unauthenticated access to account and admin APIs', async ({
    request,
  }) => {
    const getEndpoints = [
      '/api/account/me',
      '/api/account/uploaded-background',
      '/api/account/uploaded-mii',
    ];
    for (const endpoint of getEndpoints) {
      const response = await request.get(endpoint);
      expect(response.status()).toBe(401);
    }

    const postEndpoints = [
      '/api/account/tag',
      '/api/account/mii',
      '/api/account/refresh-tag',
      '/api/account/reset-private-key',
      '/api/account/export-data',
      '/api/account/delete-account',
      '/api/admin/refresh-tag',
      '/api/admin/update-gametdb',
    ];
    for (const endpoint of postEndpoints) {
      const response = await request.post(endpoint, { data: {} });
      expect(response.status()).toBe(401);
    }

    const patchResponse = await request.patch('/api/admin/update-text', {
      data: { path: 'about', text: 'test' },
    });
    expect(patchResponse.status()).toBe(401);
  });

  test('discord OAuth callback rejects missing state (CSRF guard)', async ({
    request,
  }) => {
    const response = await request.get('/api/auth/login/discord?code=fake', {
      maxRedirects: 0,
    });
    expect([302, 307, 308]).toContain(response.status());
    expect(response.headers().location).toContain('error=1');
  });

  test('rejects writes sent from another site or subdomain', async ({
    request,
  }) => {
    for (const site of ['cross-site', 'same-site']) {
      const response = await request.post('/api/auth/logout', {
        headers: { 'sec-fetch-site': site },
      });
      expect(response.status()).toBe(403);
    }
  });

  test('survives a huge leaderboard page number', async ({ request }) => {
    const response = await request.get(
      '/api/leaderboard/game-leaderboard?page=99999999999999999999'
    );
    expect(response.status()).toBe(200);
  });
});

test('answers for signed-in users are never cached', async ({ request }) => {
  const response = await request.get('/api/account/me');
  expect(response.headers()['cache-control']).toContain('no-store');
});

test('huge page numbers work on the leaderboard page', async ({ request }) => {
  const response = await request.get(
    '/game-leaderboard?page=99999999999999999999'
  );
  expect(response.status()).toBe(200);
});

test('unusual request bodies are not server errors', async ({ request }) => {
  const response = await request.post('/api/account/tag', {
    headers: { 'Content-Type': 'application/json' },
    data: 'null',
  });
  expect(response.status()).toBe(401);
});
