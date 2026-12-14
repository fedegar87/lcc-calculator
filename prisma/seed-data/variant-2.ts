import { commonInputs, energyInputs, heatingSystem } from "./shared";

export const variant2Data = {
  ...commonInputs,
  label: "VARIANT_2" as const,
  description: "Synthetic lower-cost roof and window specification. Existing PV retained outside the works.",
  energyInputs: energyInputs(50),
  costItems: [
    { category: "A1_ROOFS" as const, materialCostAgg: 95000, laborCostAgg: 70000, otherCostAgg: 4000 },
    { category: "A5_WINDOWS" as const, materialCostAgg: 70000, laborCostAgg: 50000, otherCostAgg: 2500 },
    heatingSystem,
  ],
  designCosts: [
    { lineNumber: 1, description: "Building design", preliminaryCost: 7000, definitiveCost: 5500, executiveCost: 3000, siteManagementCost: 7500 },
    { lineNumber: 2, description: "Heating design", preliminaryCost: 1000, definitiveCost: 1000, executiveCost: 1000, siteManagementCost: 3000 },
  ],
};
