/**
 * Mobile-viewport tests for the live Crypto Market Tracker dashboard
 * (plain 390×844 window — see playwright.config.ts for why this is not a
 * device emulation).
 *
 * Target: https://praveens0310.github.io/crypto-market-tracker/
 *
 * Known open defect — BUG-001: at 390px wide the 7-column table renders
 * ~711px wide, overflowing the viewport by ~321px (measured 8 Dec 2026;
 * the Selenium suite measured 343px on 4 Dec 2026 — same defect, width
 * varies slightly with the live data). The overflow test below asserts the
 * defect is STILL PRESENT (overflow > 0). That is deliberate: it documents
 * the open defect instead of deleting the check, and it fails the moment
 * the dashboard is fixed — at which point the assertion flips to `<= 0`.
 * This suite observes and reports the defect; it does not fix the
 * dashboard. See also the companion Selenium suite
 * (selenium-automation-crypto-dashboard), where the same test is xfail.
 *
 * The overflow is measured in a plain 390px window, not a mobile-device
 * emulation: with isMobile:true Chromium widens the layout viewport to fit
 * the table (innerWidth measured 711), which masks the defect.
 */
import { expect, test } from '@playwright/test';
import { DashboardPage } from '../pages/DashboardPage';

test.beforeEach(async ({ page }) => {
  await new DashboardPage(page).open();
});

test('mobile: heading, table headers and 20 rows all render', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  await expect(dashboard.heading).toContainText('Crypto Market Tracker');
  expect(await dashboard.headerTexts()).toEqual(DashboardPage.EXPECTED_HEADERS);
  const rows = await dashboard.waitForRows();
  await expect(rows).toHaveCount(20);
});

test('mobile: status leaves "Loading…" and data loads', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  const status = await dashboard.waitForStatusUpdate();
  expect(status).toMatch(/^Live data fetched/);
});

test('mobile: BUG-001 — table still overflows the 390px viewport (open defect)', async ({
  page,
}) => {
  const dashboard = new DashboardPage(page);
  await dashboard.waitForRows();
  const overflow = await dashboard.horizontalOverflowPx();
  // Deliberately > 0: the defect is open. Flip to <= 0 when it is fixed.
  expect(overflow).toBeGreaterThan(0);
});
