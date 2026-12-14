# Reproducing the apartment retrofit example

The public example compares three synthetic offers for the same 1,750 m²
apartment building. All prices, demand figures, rents and component costs are
illustrative. No pilot workbook or PHPP file is required.

Run `npm run db:seed` after applying the database migrations. The project list
can also initialise this example. Both paths use the same project and owner
IDs. They create no password and leave an existing project unchanged.

## What changes between offers

All amounts are euros. Initial investment includes the envelope, heating
system, design and site management. Heating is annual gas use in kWh per m²
of treated floor area. The remaining annual demands are identical.

| Offer | Roof and windows | Design | Site management | Investment | Heating |
|---|---:|---:|---:|---:|---:|
| Base | 358,000 | 25,000 | 12,000 | 467,000 | 35 |
| Higher insulation | 440,000 | 29,500 | 13,000 | 554,500 | 22 |
| Lower initial cost | 291,500 | 18,500 | 10,500 | 392,500 | 50 |

The existing property is already owned. Preparatory expenses (€15,000),
planning fees (€8,000) and financing (€5,000) add €28,000 to WLC at year zero.
Net annual income is €118,000. The separate income analysis uses the full
rent stream. Its payback cannot be interpreted as the incremental return on
energy savings.

## Common assumptions

* The study covers 40 years. Annual nominal interest is 1.51% and inflation is
  0.56%. The real rate used before rounding is 1.0151 / 1.0056 − 1.
* Gas costs €0.065/kWh at year zero and grows by 2% per year in real terms.
  Domestic hot water adds 12 kWh/m² annually to heating demand.
* Gross electricity demand is 35,000 kWh/year. The existing PV installation
  supplies 4,000 kWh on site and exports 10,000 kWh. Its capital and upkeep
  are outside the quoted works. The single credit is
  (4,000 × €0.22 + 10,000 × €0.08) / 14,000 = €0.12/kWh. Both prices grow
  by 2.5% per year in real terms. An equivalent calculation uses 31,000 kWh
  of imports at €0.22 and 10,000 kWh of exports at €0.08.
* Annual envelope maintenance is 1% of the roof and window costs, including
  labour and other charges. The heating system costs €72,000 at installation.
  The register below allocates that same amount to maintenance and renewals.

| Registered component | Catalogue ID | Installed cost | Annual rate | Lifetime | Renewal year |
|---|---:|---:|---:|---:|---:|
| Condensing boiler | 6 | €48,000 | 1.5% | 20 | 20 |
| Hot water tank | 72 | €12,000 | 1% | 20 | 20 |
| Piping | 63 | €12,000 | 0.5% | 30 | 30 |

Renewal replaces ordinary service for that component in the renewal year.
The year-40 residual credit before discounting is €8,000 for the piping.

## Expected results

| Offer | Gross LCC | WLC | LCC less residual credit | LCC per m² |
|---|---:|---:|---:|---:|
| Base | €1,274,857.04 | €1,302,857.04 | €1,269,364.82 | €728.49 |
| Higher insulation | €1,315,831.83 | €1,343,831.83 | €1,310,339.62 | €751.90 |
| Lower initial cost | €1,263,369.20 | €1,291,369.20 | €1,257,876.99 | €721.93 |

The results use unrounded intermediate values and round each total to cents.
The lower initial cost outweighs higher energy expenses under these assumptions.

Run `npm run test:run -- tests/engine/sensitivity-synthetic.test.ts tests/server/example-project.test.ts`
to check the three offers, their nominal cash flows, interest-rate sensitivity
and repeat provisioning. The inputs are in [prisma/seed-data](../prisma/seed-data).

## Historical cases

The original pilot workbooks are for internal review. Their PHPP links,
component classifications, electricity allocation, scope of labour and cost
coverage require verification before reuse. In particular, a repeated PHPP
reference can count the same electricity twice. The original source headings
are needed to assign that quantity to the correct end use.

The public example excludes the pilot data. The separate historical template
fixture checks four cached discount factors and empty totals. Those checks
cannot establish parity with populated pilot files or reproduce published
case-study rankings.
