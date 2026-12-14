import { commonInputs, energyInputs, heatingSystem } from "./shared";

export const baseVariantData = {
  ...commonInputs,
  label: "BASE" as const,
  description: "Synthetic reference retrofit. Existing PV retained outside the works.",
  energyInputs: energyInputs(35),
  costItems: [
    { category: "A1_ROOFS" as const, materialCostAgg: 120000, laborCostAgg: 80000, otherCostAgg: 5000 },
    { category: "A5_WINDOWS" as const, materialCostAgg: 90000, laborCostAgg: 60000, otherCostAgg: 3000 },
    heatingSystem,
  ],
  designCosts: [
    { lineNumber: 1, description: "Building design", preliminaryCost: 10000, definitiveCost: 8000, executiveCost: 4000, siteManagementCost: 9000 },
    { lineNumber: 2, description: "Heating design", preliminaryCost: 1000, definitiveCost: 1000, executiveCost: 1000, siteManagementCost: 3000 },
  ],
};
