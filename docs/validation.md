# Numerical and application checks

Run `npm run test:run` after Prisma generation. The independent cash-flow test in `tests/engine/financial-boundaries.test.ts` inflates each base-year payment before discounting it at nominal interest. It also checks the geometric series for energy, including equal escalation and discount rates.

Investment is €1,200. Land adds €100 to WLC. Starting grid and PV amounts are €160 and €30, with PV value decreasing by 1% in real terms. Annual upkeep is €15 plus €6 for equipment. A €300 renewal replaces the equipment fee every three years before the end of the study. Net receipts are €550 per year.

| Years | Interest | Inflation | Grid price change | LCC | Service residual | LCC after credit |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1% | 3% | −5% | 1,346.14 | 203.96 | 1,142.18 |
| 6 | 2% | 2% | 0% | 2,406.20 | 0.00 | 2,406.20 |
| 7 | 5.06% | 2% | 3% | 2,786.31 | 162.62 | 2,623.70 |
| 100 | 5.06% | 2% | 3% | 20,135.89 | 10.41 | 20,125.48 |

Each total is rounded independently. Subtracting two displayed numbers may differ by one cent from the net figure.

The [synthetic example](example-data.md) has independent nominal checks for each offer. UI regression tests cover percentage entry, saving drafts, signed credits and scenario ranking. Server tests check cross-project isolation, roles and exported amounts. The database integration test requires a separate migrated database via `LCC_TEST_DATABASE_URL`. Historical workbook conventions remain limited to regression tests.
