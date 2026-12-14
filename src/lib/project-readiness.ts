import { validateVariantInput } from "@/engine/validation";
import { buildVariantInput } from "@/server/trpc/routers/_shared";

export type ProjectStepId = "info" | "energy" | "construction" | "results";
export type ProjectReadiness = Record<ProjectStepId, boolean>;

type Variant = Parameters<typeof buildVariantInput>[0];
type FormVariant = Omit<Variant, "boundaryCondition"> & {
  boundaryCondition: (Omit<NonNullable<Variant["boundaryCondition"]>, "referencePeriod"> & {
    referencePeriod: unknown;
  }) | null;
};

// Validate one sheet at a time so an incomplete tariff does not hide a valid cost breakdown.
const emptyInput = buildVariantInput({
  boundaryCondition: { referencePeriod: 1 },
  energyInputs: [], costItems: [], serviceComponents: [], designCosts: [],
});

function validSection(values: Partial<typeof emptyInput>) {
  return validateVariantInput({ ...emptyInput, ...values }).length === 0;
}

/** Progress hints only. Use the same input mapping and validation as the calculation. */
export function computeProjectReadiness(
  project: { name: string; buildingUse: string },
  variant: FormVariant,
): ProjectReadiness {
  const hasArea = Boolean(project.name.trim() && project.buildingUse &&
    Number(variant.geometry?.treatedFloorArea) > 0);
  const conditions = variant.boundaryCondition;
  if (!conditions) return { info: hasArea, energy: false, construction: false, results: false };
  const input = buildVariantInput({
    ...variant,
    boundaryCondition: { ...conditions, referencePeriod: Number(conditions.referencePeriod) },
  });
  const { treatedFloorArea, incomeInput, energyInputs, energyPrices, referencePeriod,
    interestRate, inflationRate, costItems, serviceComponents, designCosts, wlcInput,
    buildingElementMaintenancePercent } = input;
  const info = hasArea && validSection({ treatedFloorArea, incomeInput });
  const hasDemand = input.energyInputs.some(row =>
    row.specificConsumption > 0 || (row.pvProductionKwh ?? 0) > 0);
  const hasCosts = input.costItems.some(row =>
    row.materialCost + row.laborCost + row.otherCost > 0);
  const energy = hasDemand && validSection({
    treatedFloorArea, energyInputs, energyPrices, referencePeriod, interestRate, inflationRate,
  });
  const construction = hasCosts && validSection({
    costItems, serviceComponents, designCosts, wlcInput, buildingElementMaintenancePercent,
  });
  const results = info && hasCosts && validateVariantInput(input).length === 0;
  return { info, energy, construction, results };
}
