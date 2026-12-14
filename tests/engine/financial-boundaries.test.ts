import { describe, expect, it } from "vitest";
import { calculateLCC, type VariantInput } from "@/engine";
import { computeDiscountFactors } from "@/engine/discount";
import { runDSA, runEE } from "@/engine/sensitivity";

function project(T: number, i: number, inflation: number, g: number): VariantInput {
  return {
    referencePeriod: T, interestRate: i, inflationRate: inflation, treatedFloorArea: 80,
    costItems: [
      { category: "A1_ROOFS", materialCost: 500, laborCost: 200, otherCost: 50 },
      { category: "B1_HEATING", materialCost: 300, laborCost: 0, otherCost: 0 },
    ],
    serviceComponents: [{
      name: "Test equipment", constructionCost: 300, en15459ComponentIndex: 1,
      lifespanOverride: 3, maintenancePctOverride: 0.02,
    }],
    buildingElementMaintenancePercent: 0.02,
    designCosts: [],
    wlcInput: {
      landCost: 100, enablingCosts: 0, planningFees: 0, userSupportPropMgmt: 0,
      userSupportCharges: 0, userSupportAdmin: 0, financeCost: 0,
      designCostsTotal: 100, siteManagementCostsTotal: 50,
    },
    energyInputs: [
      { endUse: "HEATING_1", energySourceIndex: 12, specificConsumption: 10 },
      { endUse: "PV_PRODUCTION", energySourceIndex: 13, specificConsumption: 0, pvProductionKwh: 250 },
    ],
    energyPrices: [
      { index: 12, name: "Grid", pricePerKwh: 0.2, annualIncrease: g },
      { index: 13, name: "PV", pricePerKwh: 0.12, annualIncrease: -0.01 },
    ],
    incomeInput: { rents: [{ monthlyPerM2: 1, area: 50, taxes: 50 }], otherIncomes: [] },
  };
}

describe("Independent nominal cash flows at financial boundaries", () => {
  it.each([
    [7, 0.0506, 0.02, 0.03, 2786.31],
    [6, 0.02, 0.02, 0, 2406.20],
    [1, 0.01, 0.03, -0.05, 1346.14],
    [100, 0.0506, 0.02, 0.03, 20135.89],
  ])("reconciles all streams at T=%i", (T, i, inflation, g, expected) => {
    const result = calculateLCC(project(T, i, inflation, g));
    const factor = (year: number) => (1 + inflation) ** year / (1 + i) ** year;
    let cost = 1200, receipts = 0, balance = -1200, installed = 0;
    let payback = null;
    for (let t = 1; t <= T; t++) {
      const renew = t % 3 === 0 && t < T;
      if (renew) installed = t;
      const outflow = 160 * (1 + g) ** t - 30 * 0.99 ** t + 15 + (renew ? 300 : 6);
      cost += outflow * factor(t);
      receipts += 550 * factor(t);
      balance += 550 - outflow;
      if (balance >= 0 && payback === null) payback = t;
    }
    const residual = 300 * (1 - (T - installed) / 3) * factor(T);
    const q = (1 + g) * factor(1);
    const series = Math.abs(q - 1) < 1e-12 ? T : q * (1 - q ** T) / (1 - q);
    expect(result.heatingCosts.nominal[0]).toBe(0);
    expect(result.maintenanceTotal[0]).toBe(0);
    expect(result.energyConsumed).toBeCloseTo(160 * series, 2);
    expect(result.lcc).toBe(expected);
    expect(result.lcc).toBeCloseTo(cost, 2);
    expect(result.wlc).toBeCloseTo(cost + 100, 2);
    expect(result.residualValue).toBeCloseTo(residual, 2);
    expect(result.lccNetResidual).toBeCloseTo(cost - residual, 2);
    expect(result.income?.netPresentValue).toBeCloseTo(receipts - cost, 2);
    expect(result.income?.simplePaybackYears).toBe(payback);
  });

  it("rejects unrepresentable totals, invalid uses and undefined discounts", () => {
    const input = project(7, 0.03, 0.01, 0.02);
    input.energyPrices[0].pricePerKwh = 1e308;
    expect(() => calculateLCC(input)).toThrow(/range/);
    input.energyInputs[0].endUse = "TYPO";
    expect(() => calculateLCC(input)).toThrow(/Unknown energy/);
    expect(() => computeDiscountFactors(-1, 1)).toThrow();
  });

  it("skips a two-sided step beyond the domain and refuses duplicate dimensions", () => {
    const input = project(7, 0.5, 0.01, 0.02);
    const config = { parameters: ["interestRate"], outputs: ["lcc"] as const, delta: 0.1 };
    expect(runDSA(input, config).diagnostics.skippedParameters).toEqual(["interestRate"]);
    config.parameters.push("interestRate");
    expect(() => runDSA(input, config)).toThrow(/unique/);
    expect(() => runEE(input, {
      ...config, r: 10, p: 4, seed: 42, rCandidates: 100, rSamples: 10, variationScheme: "fixedPct",
    })).toThrow(/unique/);
  });
});
