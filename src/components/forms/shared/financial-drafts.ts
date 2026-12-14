import type { EnergySourcePrice } from "@/engine/types";

export function percentageInput(displayed: number | undefined) {
  return displayed == null ? null : displayed / 100;
}

export function formatEuros(value: number) {
  return (Math.round(value * 100) / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function yearOnePrice(price: Pick<EnergySourcePrice, "pricePerKwh" | "annualIncrease"> | undefined) {
  return price ? price.pricePerKwh * (1 + price.annualIncrease) : 0;
}

/** Match the calculation's requirements without presenting a missing input as a free supply. */
export function demandIssue(
  input: { energySourceIndex: number; specificConsumption?: number | null },
  treatedFloorArea: number,
  tariff?: number,
) {
  const active = (input.specificConsumption ?? 0) > 0;
  if (!active) return input.energySourceIndex > 1 ? "Enter demand or clear the source" : null;
  if (input.energySourceIndex <= 1) return "Choose a source";
  if (!(treatedFloorArea > 0)) return "Enter floor area";
  if (!(tariff && tariff > 0)) return "Enter a tariff below";
  return null;
}

export interface AggregateCosts {
  materialCostAgg: number;
  laborCostAgg: number;
  otherCostAgg: number;
}

export const emptyCosts: AggregateCosts = {
  materialCostAgg: 0,
  laborCostAgg: 0,
  otherCostAgg: 0,
};

/** Once a detail exists the adapter ignores all three parent amounts. */
export function initialLayer(costs: AggregateCosts = emptyCosts) {
  return {
    materialCost: costs.materialCostAgg,
    laborCost: costs.laborCostAgg,
    otherCost: costs.otherCostAgg,
  };
}
