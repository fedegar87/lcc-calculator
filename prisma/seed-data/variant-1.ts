import { commonInputs, energyInputs, heatingSystem } from "./shared";

export const variant1Data = {
  ...commonInputs,
  label: "VARIANT_1" as const,
  description: "Synthetic higher insulation and window specification. Existing PV retained outside the works.",
  energyInputs: energyInputs(22),
  costItems: [
    { category: "A1_ROOFS" as const, materialCostAgg: 145000, laborCostAgg: 95000, otherCostAgg: 6000 },
    { category: "A5_WINDOWS" as const, materialCostAgg: 115000, laborCostAgg: 75000, otherCostAgg: 4000 },
    heatingSystem,
  ],
  designCosts: [
    { lineNumber: 1, description: "Building design", preliminaryCost: 12000, definitiveCost: 9500, executiveCost: 5000, siteManagementCost: 10000 },
    { lineNumber: 2, description: "Heating design", preliminaryCost: 1000, definitiveCost: 1000, executiveCost: 1000, siteManagementCost: 3000 },
  ],
};
