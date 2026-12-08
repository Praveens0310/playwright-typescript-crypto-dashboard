# Playwright + TypeScript Automation — Crypto Market Tracker

A Playwright + TypeScript test-automation suite, written from scratch using
the Page Object Model, for the live Crypto Market Tracker dashboard:
**https://praveens0310.github.io/crypto-market-tracker/**

Built to close a real skill gap: the author had a Selenium + Python suite for
the same dashboard ([selenium-automation-crypto-dashboard](https://github.com/Praveens0310/selenium-automation-crypto-dashboard))
but no Playwright + TypeScript automation. This repo is that automation,
authored with Muse's help. It is the companion to the manual-testing repo
[website-qa-testing](https://github.com/Praveens0310/website-qa-testing).

## What it covers

21 tests across desktop (1280×800) and a narrow 390×844 window:

- **Smoke** — page title, main heading, the exact 7 table headers,
  CoinGecko attribution
- **Live data** — status leaves "Loading…", 20 rows render, rank-1 row shape,
  ranks 1–20 in order, 24h-change direction classes match the sign, summary
  cards, gainer/loser summary, alerts section, liquidity ratios, USD price
  formatting, volume / market-cap formatting, reload re-fetches data
- **API-adjacent** — the CoinGecko markets API answers 200 with 20 assets,
  rank 1 Bitcoin
- **Layout** — no horizontal overflow on desktop; mobile overflow recorded
  as a known defect (see below)

The dashboard is a static page: it has no search box, form or checkout, so
there are no form/checkout flows to test. Coverage above is everything the
page actually does.

## Latest run

**21 passed, 0 failed** (8 Dec 2026, 54.6s). Full per-test results:
[`reports/playwright-run-2026-12-08.md`](reports/playwright-run-2026-12-08.md).

## Known defect — BUG-001 (open, not fixed by this suite)

At 390px wide the 7-column table renders **711px wide, overflowing the
viewport by 321px** (measured 8 Dec 2026; the Selenium suite measured 343px
on 4 Dec 2026 — same defect, width varies slightly with the live data).
`mobile: BUG-001` asserts the defect is *still present*: it passes while
the bug is open and fails the moment the dashboard is fixed, at which point
the assertion flips to `<= 0`. This suite observes and reports the defect;
it does not change the dashboard.

## How to run

```bash
npm install
npx playwright install chromium   # first run only; downloads the browser
npx playwright test
```

Requirements: Node.js 18+.

### In this sandbox only

Two environment helpers are needed here and nowhere else:

1. **Egress proxy auth** — Chromium will not send pre-emptive
   Proxy-Authorization, so browsers go through the localhost CONNECT
   forwarder in `tools/local_proxy.py` (credentials are read from the
   `https_proxy` environment variable, never stored):
   ```bash
   python3 tools/local_proxy.py   # keep running in a separate terminal
   ```
   The config detects the forwarder automatically when it is listening on
   127.0.0.1:18080. Without it, the config falls back to the `HTTPS_PROXY`
   environment variable, or no proxy at all.
2. **TLS interception** — sandbox egress is MITM'd with a custom CA, so the
   config sets `ignoreHTTPSErrors: true`. The suite tests the dashboard DOM,
   not TLS. On a normal machine, remove that line.

## Stack

- Node.js 24, TypeScript, Playwright 1.65.2
- Page Object Model (`pages/DashboardPage.ts`)
- Headless Chromium (Playwright-managed build)

## Honest limits

- Runs against the **live** dashboard and the **live** CoinGecko API: no
  data is mocked, so a CoinGecko outage or rate limit fails the data tests
  honestly rather than silently passing.
- Assertions check structure, formatting and internal consistency — not
  fixed price values, which move constantly.
- The displayed 24h change is rounded to 2 decimal places, so a displayed
  "0%" cannot decide the expected direction class (a true −0.004% shows as
  "0%" while the class follows the true negative sign); the direction test
  skips displayed-0% rows for that reason.
- The mobile overflow is measured in a plain 390px window, not a
  mobile-device emulation: with `isMobile: true` Chromium widens the layout
  viewport to fit the table (innerWidth measured 711px), which masks the
  defect. Same method as the companion Selenium suite.
- Desktop + one phone width only (1280×800, 390×844); no tablet viewport,
  no Firefox run in this suite (Firefox coverage lives in the manual
  website-qa-testing repo).
- Authored with Muse's help; the author wrote the test plan and cases with
  Muse and ran the suite against the live site.
