# Financial calculation method

The study covers one building over T whole years (1–100). State the common price year, currency, tax treatment, service levels and treated floor area before comparing alternatives. Costs are in euros. Energy quantities are annual final energy. The project calculation excludes demolition, disposal, emissions and macroeconomic externalities.

## Timing and investment

Let i be nominal interest and π general inflation. The real discount rate is r = (i − π)/(1 + π). A payment at year-end t has present-value factor d(t) = (1 + r)⁻ᵗ. Investment occurs at t = 0. Operations cover t = 1 through T. Money is rounded to cents at output. The PDF and some summaries display whole euros. The legacy JSON series named `nominal` contains undiscounted base-year payments.

For detailed cost items, material cost is the larger of the lump sum and quantity times unit price. Add labour and other costs. When detail exists, its sum replaces the category aggregate. Include initial equipment costs here once. The service register uses these costs to calculate upkeep, renewal and residual value.

Initial investment I comprises construction, three design phases and site management. WLC adds land (total or area times price), enabling costs, planning fees, property management, charges, administration and finance entered as initial costs.

## Energy and services

Annual demand is specific consumption times treated floor area. For each end use and each system, the discounted expense is Q × p₀ × (1 + g)ᵗ × d(t), with real price change g. The first annual payment includes one price change. For nominal price growth h, enter (1 + h)/(1 + π) − 1. All percentages in the form are percentage points, so 0.4 means 0.4%.

PV uses tariff 13. For gross demand enter all PV generation with a weighted value of self-consumption and exports. For net grid purchases enter electricity exported only, at its sale price. Avoid counting self-consumption twice.

Group A upkeep is a user-defined share of the full construction cost of those elements. Registered services use the life L and maintenance rate from the historical CRAVEzero catalogue. An absent chimney rate is treated as zero. Check the assumption against the project. At multiples of L strictly before T, a full replacement takes the place of ordinary upkeep for that component. Discount each payment by d(t).

LCC = I + discounted purchases − discounted PV credit + discounted upkeep and renewals. For a service last installed at s, its remaining value is C × max(0, 1 − (T − s)/L) × d(T). The separate net figure subtracts that credit from LCC. No sale price is inferred.

Annual receipts equal rents (monthly rate × area × 12) and other income less entered taxes. Simple payback is the first year-end when cumulative undiscounted receipts cover I and operating payments including replacements. Net present value equals discounted receipts less LCC. Both exclude additional WLC costs and the service residual.

## Sensitivity

Local DSA averages the absolute relative LCC changes for symmetric steps and divides by the relative input step. The UI uses ±10%. Zero baseline outputs are undefined. Zero inputs and out-of-domain steps are skipped. The service multiplier applies to all registered components.

Elementary effects use a seeded Morris grid with both step directions and a spread-based sample selection. Orient differences from lower to higher input. Report the mean, mean absolute change and sample standard deviation in euros per grid step. The box plot describes sampled outputs. No probability of future costs is inferred. The mixed scheme uses 0.25–5% interest, 1–2% Group A upkeep, 0.5–1.5 times service rates, and ±10% on relevant construction costs. These are screening assumptions. The registry includes up to eight factors. With ten trajectories, the count is 1 + 10 × (active factors + 1).

## References and limits

[ISO 15686-5:2017](https://committee.iso.org/standard/61148.html?browse=ics), [UNI EN 16627:2015](https://store.uni.com/uni-en-16627-2015) and [UNI EN 15459-1:2018](https://store.uni.com/uni-en-15459-1-2018) provide background on scope and economic evaluation. The catalogue reproduces the CRAVEzero workbook. [Kneifel and Webb, NIST Handbook 135, 2025](https://doi.org/10.6028/NIST.HB.135e2025) covers discounting conventions. Sensitivity screening adapts [Pernetti, Garzia and Filippi Oberegger (2021)](https://doi.org/10.1016/j.scs.2021.103139).

The financial calculation makes no claim of complete standards compliance or regulatory cost-optimal reporting under [Directive (EU) 2024/1275](https://eur-lex.europa.eu/eli/dir/2024/1275/oj/eng), [Regulation (EU) 2025/2273](https://eur-lex.europa.eu/eli/reg_del/2025/2273/oj/eng) or its [application guidance](https://eur-lex.europa.eu/eli/C/2025/6439/oj/eng/pdf).
