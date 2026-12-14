import { describe, expect, it } from "vitest";
import { calculateLCC } from "@/engine";
import { getEN15459Component } from "@/engine/constants";
import { runDSA } from "@/engine/sensitivity";
import { listApplicableParameters } from "@/engine/sensitivity/parameters";
import { buildVariantInput } from "@/server/trpc/routers/_shared";
import { BOUNDARY_CONDITIONS } from "../../prisma/seed-data/shared";
import { baseVariantData } from "../../prisma/seed-data/base-variant";
import { variant1Data } from "../../prisma/seed-data/variant-1";
import { variant2Data } from "../../prisma/seed-data/variant-2";

// Independent check in nominal euros. Expenses are indexed for general
// inflation before discounting, and only energy has additional real growth.
function nominalLcc(investment: number, envelope: number, heating: number, rate: number) {
  let cost = investment;
  for (let year = 1; year <= 40; year++) {
    const gas = (heating + 12) * 1750 * 0.065 * 1.02 ** year;
    const purchases = (20 * 1750 - 4000) * 0.22;
    const exports = 10000 * 0.08;
    const electricity = (purchases - exports) * 1.025 ** year;
    const boilerAndTank = year === 20 ? 60000 : 48000 * 0.015 + 12000 * 0.01;
    const piping = year === 30 ? 12000 : 12000 * 0.005;
    const payment = gas + electricity + envelope * 0.01 + boilerAndTank + piping;
    cost += payment * 1.0056 ** year / (1 + rate) ** year;
  }
  return cost;
}

describe.each([
  { sample: baseVariantData, investment: 467000, envelope: 358000, heating: 35, payback: 5 },
  { sample: variant1Data, investment: 554500, envelope: 440000, heating: 22, payback: 6 },
  { sample: variant2Data, investment: 392500, envelope: 291500, heating: 50, payback: 4 },
])("Synthetic retrofit $sample.label", ({ sample, investment, envelope, heating, payback }) => {
  const input = buildVariantInput({ ...sample, boundaryCondition: BOUNDARY_CONDITIONS });
  const result = calculateLCC(input);

  it("reconciles service types and installed costs to the construction estimate", () => {
    const services = sample.serviceComponents;
    expect(services.map(s => getEN15459Component(s.en15459ComponentIndex)?.name)).toEqual([
      "Boiler condensing", "Tank storage for DHW", "Piping systems",
    ]);
    expect(services.reduce((sum, s) => sum + s.constructionCost, 0))
      .toBe(result.constructionByCategory.B1_HEATING);
    expect(result.totalConstruction + result.designCosts + result.buildingSiteManagement)
      .toBe(investment);
  });

  it("agrees with dated nominal cash flows under the alternative net-import PV convention", () => {
    const gross = nominalLcc(investment, envelope, heating, 0.0151);
    const residual = 8000 * 1.0056 ** 40 / 1.0151 ** 40;
    expect(result.lcc).toBeCloseTo(gross, 2);
    expect(result.wlc).toBeCloseTo(gross + 28000, 2);
    expect(result.residualValue).toBeCloseTo(residual, 2);
    expect(result.lccNetResidual).toBeCloseTo(gross - residual, 2);
    expect(result.kpiLCCPerM2).toBeCloseTo(gross / 1750, 2);
    expect(result.income?.simplePaybackYears).toBe(payback);
  });

  it("reconciles both interest-rate perturbations against independent nominal schedules", () => {
    const parameters = listApplicableParameters(input).map(p => p.id);
    const run = runDSA(input, { parameters, outputs: ["lcc"], delta: 0.1 });
    const rate = run.entries.find(e => e.parameterId === "interestRate")!;
    expect(rate.plusOutput).toBeCloseTo(nominalLcc(investment, envelope, heating, 0.01661), 2);
    expect(rate.minusOutput).toBeCloseTo(nominalLcc(investment, envelope, heating, 0.01359), 2);
    expect(run.diagnostics.engineRuns).toBe(1 + 2 * parameters.length);
    expect(run.diagnostics.skippedParameters).toEqual([]);
  });
});
