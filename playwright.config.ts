import { defineConfig, devices } from '@playwright/test';
import { spawnSync } from 'node:child_process';

/**
 * Playwright config for the live Crypto Market Tracker dashboard.
 *
 * Sandbox-only notes (see README.md "Running in this sandbox"):
 * - Egress goes through an authenticated proxy. The proxy URL is read from
 *   the HTTPS_PROXY / https_proxy environment variable at run time and is
 *   never stored in this repo. Chromium will not send pre-emptive
 *   Proxy-Authorization, so in this sandbox the browser goes through the
 *   localhost CONNECT forwarder in tools/local_proxy.py (started separately;
 *   the config detects it automatically). On a normal machine the env proxy
 *   is used directly, or no proxy at all when none is set.
 * - Sandbox egress TLS is intercepted with a custom CA, so
 *   ignoreHTTPSErrors is on here. On a normal machine / in CI, remove it.
 */
function proxyFromEnv() {
  // Sandbox-only: if the local CONNECT forwarder (tools/local_proxy.py) is
  // listening, route through it — it adds Proxy-Authorization upstream, which
  // Chromium will not do itself. Detected with a fast synchronous probe so a
  // plain `npx playwright test` works both here and on a normal machine.
  if (localForwarderUp()) return { server: 'http://127.0.0.1:18080' };
  const raw = process.env.HTTPS_PROXY || process.env.https_proxy;
  if (!raw) return undefined;
  try {
    const u = new URL(raw);
    return {
      server: `${u.protocol}//${u.hostname}:${u.port}`,
      username: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
    };
  } catch {
    return undefined;
  }
}

const proxy = proxyFromEnv();

/** True when something is listening on the local forwarder port (18080). */
function localForwarderUp(): boolean {
  try {
    const probe = spawnSync(
      process.execPath,
      [
        '-e',
        `require('node:net').connect(18080, '127.0.0.1')` +
          `.on('connect', () => process.exit(0)).on('error', () => process.exit(1));` +
          `setTimeout(() => process.exit(1), 500);`,
      ],
      { timeout: 2000 },
    );
    return probe.status === 0;
  } catch {
    return false;
  }
}

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 2,
  timeout: 90_000,
  expect: { timeout: 30_000 },
  reporter: [['list'], ['html', { outputFolder: 'reports/playwright-html', open: 'never' }]],
  use: {
    baseURL: 'https://praveens0310.github.io/crypto-market-tracker/',
    trace: 'on-first-retry',
    ignoreHTTPSErrors: true,
    ...(proxy ? { proxy } : {}),
  },
  projects: [
    {
      name: 'chromium-desktop',
      testMatch: 'dashboard.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'chromium-mobile',
      testMatch: 'mobile.spec.ts',
      // Plain 390px window, NOT a mobile-device emulation: with
      // isMobile:true Chromium widens the layout viewport to fit the table
      // (innerWidth measured 711), which masks the overflow BUG-001. A
      // plain narrow window measures it the same way the companion Selenium
      // suite does (its mobile driver is a 390px desktop window).
      use: { viewport: { width: 390, height: 844 } },
    },
  ],
});
