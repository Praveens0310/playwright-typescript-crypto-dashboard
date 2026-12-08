# Playwright run — 8 Dec 2026

Target: https://praveens0310.github.io/crypto-market-tracker/ (live, CoinGecko API live)
Command: `npx playwright test` (Playwright 1.65.2, Chromium, 2 workers)
Result: **21 passed, 0 failed** (54.6s)

## chromium-desktop (18 tests, `tests/dashboard.spec.ts`)

| # | Test | Result |
|---|------|--------|
| 1 | page title names the dashboard | pass |
| 2 | main heading is visible | pass |
| 3 | table has the exact 7 expected headers | pass |
| 4 | source attribution names CoinGecko | pass |
| 5 | status leaves "Loading…" and reports live data fetched | pass |
| 6 | exactly 20 asset rows render | pass |
| 7 | rank-1 row is Bitcoin with a USD price | pass |
| 8 | rows are ranked 1–20 in order | pass |
| 9 | 24h-change direction class matches the sign for every row | pass |
| 10 | summary cards render: 4 cards, all non-empty, BTC card is a $ value | pass |
| 11 | daily summary names a top gainer and a top loser | pass |
| 12 | alerts section lists big movers or states there are none | pass |
| 13 | liquidity values are 4-decimal ratios below 10 | pass |
| 14 | every price is formatted as USD | pass |
| 15 | volume and market cap are formatted as whole-dollar amounts | pass |
| 16 | no horizontal overflow on desktop | pass |
| 17 | CoinGecko markets API answers 200 with 20 assets, rank 1 Bitcoin | pass |
| 18 | reload re-fetches live data | pass |

## chromium-mobile (3 tests, `tests/mobile.spec.ts`, plain 390×844 window)

| # | Test | Result |
|---|------|--------|
| 19 | mobile: heading, table headers and 20 rows all render | pass |
| 20 | mobile: status leaves "Loading…" and data loads | pass |
| 21 | mobile: BUG-001 — table still overflows the 390px viewport (open defect) | pass (defect confirmed present: scrollWidth 711px vs viewport 390px, overflow 321px) |

## Notes from this run

- Two tests failed on the first full run and were investigated, not deleted:
  - The change-direction test failed on USDC showing "0%" with class "down": the displayed change is rounded to 2dp, so a true −0.004% shows as "0%". The test now skips displayed-0% rows, which cannot decide the expected class (comment in the test). The same latent flaw exists in the companion Selenium suite.
  - The mobile overflow test failed under Pixel 7 device emulation because Chromium widens the layout viewport to 711px, masking the overflow. The suite now measures it in a plain 390px window (same method as the Selenium suite), where BUG-001 is confirmed still open.
