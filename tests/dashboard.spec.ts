/**
 * Smoke + regression tests for the live Crypto Market Tracker dashboard.
 *
 * Target: https://praveens0310.github.io/crypto-market-tracker/
 * Data loads live from the CoinGecko public API, so data-dependent tests wait
 * (up to 30s) for rows to render. If the API is unreachable those tests fail
 * honestly — nothing is mocked and no data is faked.
 *
 * The dashboard is a static page: it has no search box, form or checkout, so
 * there are no form/checkout flows to test. Coverage below is everything the
 * page actually does: structure, live data, formatting, layout and the API
 * it depends on.
 */
import { expect, test } from '@playwright/test';
import { DashboardPage } from '../pages/DashboardPage';

const PRICE_RE = /^\$[\d,]+(\.\d+)?$/;
const INT_USD_RE = /^\$[\d,]+$/;
const LIQUIDITY_RE = /^\d\.\d{4}$/;
const COINGECKO_URL =
  'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=20&page=1&sparkline=false&price_change_percentage=24h';

test.beforeEach(async ({ page }) => {
  await new DashboardPage(page).open();
});

// --- Static structure (smoke) ----------------------------------------------

test('page title names the dashboard', async ({ page }) => {
  await expect(page).toHaveTitle(/Crypto Market Tracker/);
});

test('main heading is visible', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  await expect(dashboard.heading).toContainText('Crypto Market Tracker');
});

test('table has the exact 7 expected headers', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  expect(await dashboard.headerTexts()).toEqual(DashboardPage.EXPECTED_HEADERS);
});

test('source attribution names CoinGecko', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  await expect(dashboard.footer).toContainText('CoinGecko');
});

// --- Live data ---------------------------------------------------------------

test('status leaves "Loading…" and reports live data fetched', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  const status = await dashboard.waitForStatusUpdate();
  expect(status).toMatch(/^Live data fetched/);
});

test('exactly 20 asset rows render', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  const rows = await dashboard.waitForRows();
  await expect(rows).toHaveCount(20);
});

test('rank-1 row is Bitcoin with a USD price', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  const rows = await dashboard.waitForRows();
  const cells = await DashboardPage.rowCells(rows.first());
  expect(cells[0]).toBe('1');
  expect(cells[1]).toBe('Bitcoin (BTC)');
  expect(cells[2]).toMatch(PRICE_RE);
});

test('rows are ranked 1–20 in order', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  const rows = await dashboard.waitForRows();
  const ranks = await rows.locator('td:first-child').allTextContents();
  expect(ranks).toEqual(Array.from({ length: 20 }, (_, i) => String(i + 1)));
});

test('24h-change direction class matches the sign for every row', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  const rows = await dashboard.waitForRows();
  const count = await rows.count();
  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    const cells = await DashboardPage.rowCells(row);
    const changeText = cells[3].replace('%', '');
    if (changeText === '—' || changeText === '') continue;
    const value = parseFloat(changeText);
    // The displayed change is rounded to 2dp, so a displayed 0% can hide a
    // tiny true value (e.g. -0.004% shows as "0%" while the class follows
    // the true negative sign). Such rows cannot decide the expected class.
    if (value === 0) continue;
    const cls = await DashboardPage.rowChangeClass(row);
    expect(cls, `${cells[1]}: change ${value}% has class ${JSON.stringify(cls)}`).toBe(
      value >= 0 ? 'up' : 'down',
    );
  }
});

test('summary cards render: 4 cards, all non-empty, BTC card is a $ value', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  await dashboard.waitForRows();
  await expect(dashboard.cards).toHaveCount(4);
  const values = await dashboard.cardValues();
  for (const value of values) {
    expect(value, 'a summary card rendered with an empty value').not.toBe('');
  }
  expect(values[3]).toMatch(PRICE_RE);
});

test('daily summary names a top gainer and a top loser', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  await dashboard.waitForRows();
  await expect(dashboard.summary).toContainText('Top gainer:');
  await expect(dashboard.summary).toContainText('Top loser:');
});

test('alerts section lists big movers or states there are none', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  await dashboard.waitForRows();
  const text = (await dashboard.alerts.textContent()) ?? '';
  expect(text).not.toBe('');
  expect(text.includes('%') || text.includes('No asset moved 5% or more')).toBe(true);
});

test('liquidity values are 4-decimal ratios below 10', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  const rows = await dashboard.waitForRows();
  const count = await rows.count();
  for (let i = 0; i < count; i++) {
    const cells = await DashboardPage.rowCells(rows.nth(i));
    const liquidity = cells[6];
    if (liquidity === '—') continue;
    expect(liquidity, `bad liquidity value: ${JSON.stringify(liquidity)}`).toMatch(LIQUIDITY_RE);
    expect(parseFloat(liquidity)).toBeGreaterThanOrEqual(0);
    expect(parseFloat(liquidity)).toBeLessThan(10);
  }
});

test('every price is formatted as USD', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  const rows = await dashboard.waitForRows();
  const count = await rows.count();
  for (let i = 0; i < count; i++) {
    const cells = await DashboardPage.rowCells(rows.nth(i));
    expect(cells[2], `price not USD-formatted: ${JSON.stringify(cells[2])}`).toMatch(PRICE_RE);
  }
});

test('volume and market cap are formatted as whole-dollar amounts', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  const rows = await dashboard.waitForRows();
  const count = await rows.count();
  for (let i = 0; i < count; i++) {
    const cells = await DashboardPage.rowCells(rows.nth(i));
    expect(cells[4], `volume not $ integer: ${JSON.stringify(cells[4])}`).toMatch(INT_USD_RE);
    expect(cells[5], `market cap not $ integer: ${JSON.stringify(cells[5])}`).toMatch(INT_USD_RE);
  }
});

// --- Layout ------------------------------------------------------------------

test('no horizontal overflow on desktop', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  await dashboard.waitForRows();
  expect(await dashboard.horizontalOverflowPx()).toBeLessThanOrEqual(0);
});

// --- API-adjacent ------------------------------------------------------------

test('CoinGecko markets API answers 200 with 20 assets, rank 1 Bitcoin', async ({
  page,
}) => {
  const response = await page.request.get(COINGECKO_URL);
  expect(response.status(), `CoinGecko API returned ${response.status()}`).toBe(200);
  const coins = (await response.json()) as Array<{ market_cap_rank: number; name: string }>;
  expect(coins).toHaveLength(20);
  const rankOne = coins.find((c) => c.market_cap_rank === 1);
  expect(rankOne?.name).toBe('Bitcoin');
});

// --- Interaction -------------------------------------------------------------

test('reload re-fetches live data', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  await dashboard.waitForRows();
  await page.reload();
  const status = await dashboard.waitForStatusUpdate();
  expect(status).toMatch(/^Live data fetched/);
  const rows = await dashboard.waitForRows();
  await expect(rows).toHaveCount(20);
});
