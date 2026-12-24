import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
});

// Only loginCookie.js is imported: app.js or db.js would connect to the real database here.
test('the login cookie is Secure in production', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('DATABASE_URL', 'postgresql://user:password@localhost:5432/app');
  vi.stubEnv('JWT_SECRET', 'a secret of 32 characters or more');
  vi.resetModules();
  const { setLoginCookie } = await import('../src/utils/loginCookie.js');
  const res = { cookie: vi.fn() };

  setLoginCookie(res, 1);

  expect(res.cookie).toHaveBeenCalledExactlyOnceWith(
    'token',
    expect.any(String),
    expect.objectContaining({ secure: true })
  );
});
