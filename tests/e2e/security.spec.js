const { test, expect } = require('@playwright/test');

test.describe('Security headers and API hardening', () => {
  test('home page sends security headers', async ({ request }) => {
    const response = await request.get('/');
    const headers = response.headers();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy']).toBe(
      'camera=(), microphone=(), geolocation=()'
    );
  });

  test('private account endpoints reject unauthenticated requests', async ({
    request,
  }) => {
    const checks = [
      { method: 'get', path: '/api/account/me' },
      { method: 'get', path: '/api/account/uploaded-background' },
      { method: 'get', path: '/api/account/uploaded-mii' },
      { method: 'post', path: '/api/account/export-data' },
      { method: 'post', path: '/api/account/refresh-tag' },
      { method: 'post', path: '/api/account/reset-private-key' },
      { method: 'post', path: '/api/account/delete-account' },
      { method: 'post', path: '/api/account/tag', data: {} },
      { method: 'post', path: '/api/account/mii', data: {} },
      { method: 'post', path: '/api/account/background-upload' },
      { method: 'post', path: '/api/account/mii-upload' },
    ];

    for (const check of checks) {
      const response = await request[check.method](check.path, {
        data: check.data,
      });
      expect(response.status(), `${check.method.toUpperCase()} ${check.path}`).toBe(401);
    }
  });

  test('admin endpoints reject unauthenticated requests', async ({ request }) => {
    expect((await request.post('/api/admin/refresh-tag', { data: {} })).status()).toBe(401);
    expect((await request.post('/api/admin/update-gametdb')).status()).toBe(401);
    expect((await request.patch('/api/admin/update-text', { data: {} })).status()).toBe(401);
  });

  test('cover and CMOC endpoints reject invalid and traversal inputs', async ({
    request,
  }) => {
    expect((await request.get('/api/cover/wii/..%2F..%2Fetc')).status()).toBe(400);
    expect((await request.get('/api/cover/invalid/RSBP01')).status()).toBe(400);
    expect((await request.get('/api/cover/wii/ab')).status()).toBe(400);
    expect((await request.get('/api/cmoc/notanumber12')).status()).toBe(400);
    expect((await request.get('/api/cmoc/123')).status()).toBe(400);
  });

  test('update-tag endpoints reject missing or malformed parameters', async ({
    request,
  }) => {
    expect((await request.get('/api/update-tag/wii')).status()).toBe(400);
    expect((await request.get('/api/update-tag/wii?key=abc&game=../../')).status()).toBe(400);
    expect((await request.get('/api/update-tag/3ds')).status()).toBe(400);
    expect((await request.get('/api/update-tag/switch')).status()).toBe(400);
    expect((await request.get('/api/update-tag/wiiu')).status()).toBe(400);
  });

  test('discord OAuth login sets state parameter and rejects missing state callback', async ({
    request,
  }) => {
    const startResponse = await request.post('/api/auth/login/discord', {
      maxRedirects: 0,
    });
    expect(startResponse.status()).toBe(302);
    const location = startResponse.headers().location || '';
    const authUrl = new URL(location);
    expect(authUrl.searchParams.get('state')).toBeTruthy();

    const callbackResponse = await request.get(
      '/api/auth/login/discord?code=fake-code',
      { maxRedirects: 0 }
    );
    expect([302, 307]).toContain(callbackResponse.status());
    expect(callbackResponse.headers().location).toContain('error=1');
  });

  test('WAD endpoint rejects invalid usernames', async ({ request }) => {
    const response = await request.get('/api/user/bad;id/riitag.wad');
    expect(response.status()).toBe(400);
  });
});
