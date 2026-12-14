import { getMethodDefaults } from "../../src/engine/method-profiles";

const defaults = getMethodDefaults("CRAVEZERO_LEGACY");

export const PROJECT_META = {
  name: "Synthetic example · Apartment retrofit",
  buildingUse: "RESIDENTIAL_MULTI" as const,
  country: "Austria",
  city: "Innsbruck",
  constructionYear: 2000,
};

export const BOUNDARY_CONDITIONS = {
  referencePeriod: defaults.referencePeriod,
  interestRate: defaults.interestRate,
  inflationRate: defaults.inflationRate,
  energyPrices: [
    { index: 3, name: "Natural Gas", pricePerKwh: 0.065, annualIncrease: 0.02 },
    { index: 12, name: "National Electricity-Mix", pricePerKwh: 0.22, annualIncrease: 0.025 },
    // Both the avoided import price and export tariff grow at the same real rate.
    // (4,000 × €0.22 + 10,000 × €0.08) / 14,000 = €0.12 per kWh.
    { index: 13, name: "Electricity from Photovoltaics", pricePerKwh: 0.12, annualIncrease: 0.025 },
  ],
};

/** Fixed service level and financial boundary for all three synthetic offers. */
export const commonInputs = {
  geometry: {
    grossFloorArea: 2000,
    netFloorArea: 1800,
    treatedFloorArea: 1750,
    grossVolume: 6000,
    totalThermalEnvelope: 2400,
    windowArea: 300,
    pvInstalledCapacity: 14,
  },
  wlcInput: {
    landCostMode: "TOTAL_COST" as const,
    landCostTotal: 0,
    enablingCost1: 15000,
    planningFees1: 8000,
    financeCost: 5000,
  },
  incomeInput: {
    rent1MonthlyPerM2: 8,
    rent1Area: 1200,
    rent1Taxes: 2400,
    otherIncome1: 6000,
    otherIncome1Taxes: 800,
  },
  maintenanceConfig: {
    buildingElementMaintenancePercent: 0.01,
  },
  // These installed costs are already in B1. The register schedules only
  // service, renewals and the remaining value of the last installation.
  serviceComponents: [
    { name: "Condensing boiler", constructionCost: 48000, en15459ComponentIndex: 6 },
    { name: "Hot water storage tank", constructionCost: 12000, en15459ComponentIndex: 72 },
    { name: "Piping system", constructionCost: 12000, en15459ComponentIndex: 63 },
  ],
};

export const heatingSystem = {
  category: "B1_HEATING" as const,
  materialCostAgg: 45000,
  laborCostAgg: 25000,
  otherCostAgg: 2000,
};

export function energyInputs(heating: number) {
  return [
    { endUse: "HEATING_1" as const, energySourceIndex: 3, specificConsumption: heating },
    { endUse: "DHW_1" as const, energySourceIndex: 3, specificConsumption: 12 },
    { endUse: "HOUSEHOLD_ELECTRICITY" as const, energySourceIndex: 12, specificConsumption: 20 },
    // Gross electricity demand above. The existing PV system is outside the retrofit works.
    { endUse: "PV_PRODUCTION" as const, energySourceIndex: 13, specificConsumption: 0, pvProductionKwh: 14000 },
  ];
}
