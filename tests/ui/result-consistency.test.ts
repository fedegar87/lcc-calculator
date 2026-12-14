import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WLCBreakdownTable } from "@/components/results/breakdown-table";
import { calculateLCC } from "@/engine";
import { comparable, resultCsv } from "@/lib/results/report";
import { inputWith } from "../engine/helpers";

describe("Reported amounts and comparable scenarios", () => {
  const result = calculateLCC(inputWith({
    referencePeriod: 1, interestRate: 0, inflationRate: 0, treatedFloorArea: 10,
    serviceComponents: [], buildingElementMaintenancePercent: 0,
    costItems: [{ category: "A1_ROOFS", materialCost: 80, laborCost: 0, otherCost: 0 }],
    designCosts: [],
    wlcInput: {
      landCost: 0, enablingCosts: 0, planningFees: 0, userSupportPropMgmt: 0,
      userSupportCharges: 0, userSupportAdmin: 0, financeCost: 0,
      designCostsTotal: 0, siteManagementCostsTotal: 20,
    },
    energyInputs: [{ endUse: "PV_PRODUCTION", energySourceIndex: 13, specificConsumption: 0, pvProductionKwh: 1000 }],
    energyPrices: [{ index: 13, name: "PV", pricePerKwh: 0.20, annualIncrease: 0 }],
  }));
  it("keeps a negative total and subtracts each credit only once", () => {
    expect(result.lcc).toBe(-100);
    const text = renderToStaticMarkup(createElement(WLCBreakdownTable, result)).replace(/<[^>]+>/g, "");
    expect(text).toMatch(/Life-Cycle Cost \(LCC\)-€?100/);
    expect(text).toMatch(/PV Energy Produced-€?200/);
    expect(resultCsv(result)).toContain('"Site management","20"');
    expect(resultCsv(result)).toContain('"LCC","-100"');
    expect(resultCsv(result)).toContain('"PV credit","-200"');
  });
  it("does not rank drafts, different areas or different horizons", () => {
    expect(comparable([result, result])).toBe(true);
    expect(comparable([result, { ...result, referencePeriod: 40 }])).toBe(false);
    expect(comparable([result, { ...result, totalConstruction: 0 }])).toBe(false);
    expect(comparable([result, { ...result, treatedFloorArea: 9 }])).toBe(false);
  });
});
