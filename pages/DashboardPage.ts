/**
 * Page Object for the live Crypto Market Tracker dashboard.
 *
 * Target under test: https://praveens0310.github.io/crypto-market-tracker/
 * (the static GitHub Pages dashboard from the crypto-market-tracker repo).
 * Data loads asynchronously from the CoinGecko public API, so every
 * data-dependent accessor waits for rows to appear first.
 */
import { expect, type Locator, type Page } from '@playwright/test';

export class DashboardPage {
  static readonly URL = 'https://praveens0310.github.io/crypto-market-tracker/';

  static readonly EXPECTED_HEADERS = [
    '#',
    'Asset',
    'Price (USD)',
    '24h change',
    '24h volume (USD)',
    'Market cap (USD)',
    'Liquidity: 24h vol / mkt cap',
  ];

  readonly page: Page;
  readonly heading: Locator;
  readonly status: Locator;
  readonly cards: Locator;
  readonly summary: Locator;
  readonly tableHeaders: Locator;
  readonly rows: Locator;
  readonly alerts: Locator;
  readonly footer: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.locator('h1');
    this.status = page.locator('#status');
    this.cards = page.locator('#cards .card');
    this.summary = page.locator('#summary');
    this.tableHeaders = page.locator('table thead th');
    this.rows = page.locator('#rows tr');
    this.alerts = page.locator('#alerts');
    this.footer = page.locator('p.muted').last();
  }

  async open(): Promise<this> {
    await this.page.goto(DashboardPage.URL);
    return this;
  }

  /** Wait until the "Loading…" status is replaced (live data or an error). */
  async waitForStatusUpdate(): Promise<string> {
    await expect(this.status).not.toHaveText('Loading…', { timeout: 30_000 });
    return (await this.status.textContent()) ?? '';
  }

  /** Wait until at least one asset row has rendered, then return all rows. */
  async waitForRows(): Promise<Locator> {
    await expect(this.rows.first()).toBeVisible({ timeout: 30_000 });
    return this.rows;
  }

  async headerTexts(): Promise<string[]> {
    return this.tableHeaders.allTextContents();
  }

  async cardValues(): Promise<string[]> {
    return this.cards.locator('b').allTextContents();
  }

  /** Cell texts of one row, in column order. */
  static async rowCells(row: Locator): Promise<string[]> {
    return row.locator('td').allTextContents();
  }

  /** The `up` / `down` class of a row's 24h-change cell. */
  static async rowChangeClass(row: Locator): Promise<string> {
    return (await row.locator('td').nth(3).getAttribute('class')) ?? '';
  }

  /** Pixels the document overflows the viewport by (0 = no overflow). */
  async horizontalOverflowPx(): Promise<number> {
    return this.page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
  }
}
