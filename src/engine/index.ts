// Main calculation engine orchestrator
// Calls all modules in dependency order and assembles LCCResult

import type {
  VariantInput,
  LCCResult,
  EngineConfig,
  FormulaMode,
  YearlyEnergyCosts,
} from './types';
import { DEFAULT_ENGINE_CONFIG, ENGINE_VERSION } from './types';
import { validateVariantInput } from './validation';
import { computeRealInterestRate } from './discount';
import { computeEnergyCosts } from './energy';
import { computeMaintenanceCosts } from './maintenance';
import { computeResidualValue } from './residual';
import { computeIncome } from './income';
import { aggregateResults } from './aggregate';

export type { VariantInput, LCCResult, EngineConfig, FormulaMode };
export { DEFAULT_ENGINE_CONFIG, ENGINE_VERSION };

function roundCurrency(v: number): number {
  if (!Number.isFinite(v * 100)) throw new Error('Calculation exceeds the supported monetary range');
  return Math.round(v * 100) / 100;
}

function roundRate(v: number): number {
  if (!Number.isFinite(v * 10000)) throw new Error('Calculation exceeds the supported ratio range');
  return Math.round(v * 10000) / 10000;
}

function roundYearlyCosts(yc: YearlyEnergyCosts): YearlyEnergyCosts {
  return {
    nominal: yc.nominal.map(roundCurrency),
    actualized: yc.actualized.map(roundCurrency),
    cumulated: yc.cumulated.map(roundCurrency),
  };
}

/**
 * Main engine entry point. Pure function: input -> validated -> computed -> rounded -> LCCResult.
 * Throws on invalid input.
 */
export function calculateLCC(
  input: VariantInput,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): LCCResult {
  const engineConfig: EngineConfig = {
    ...DEFAULT_ENGINE_CONFIG,
    ...config,
  };

  // 1. VALIDATE
  const errors = validateVariantInput(input);
  if (errors.length > 0) {
    throw new Error(`Invalid input: ${errors.join(', ')}`);
  }

  if (engineConfig.maxReplacementCycles != null &&
      (!Number.isInteger(engineConfig.maxReplacementCycles) || engineConfig.maxReplacementCycles < 0)) {
    throw new Error('Replacement limit must be a non-negative whole number');
  }

  // 2. DISCOUNT (FIN-001, FIN-002)
  const rr = computeRealInterestRate(
    input.interestRate,
    input.inflationRate,
    engineConfig.formulaMode,
  );

  // 3. ENERGY (NRG-001..007)
  const energy = computeEnergyCosts(input, rr, engineConfig.formulaMode);

  // 4. MAINTENANCE (MNT-001..004, CAL-005..008)
  const maintenance = computeMaintenanceCosts(input, engineConfig);

  // 5. AGGREGATE (AGG-001..014, CAL-001..004)
  const agg = aggregateResults(
    input.costItems,
    input.wlcInput,
    energy,
    maintenance,
    input.referencePeriod,
    input.treatedFloorArea,
    engineConfig.formulaMode,
  );

  // 6. RESIDUAL VALUE (RES-001)
  const residual = computeResidualValue(
    input.serviceComponents,
    input.referencePeriod,
    rr,
    engineConfig,
  );
  const lccNetResidual = agg.lcc - residual.totalResidualValue;

  // 7. INCOME (INC-001..003)
  const income = computeIncome(
    input.incomeInput,
    agg.lcc,
    rr,
    agg.totalConstruction + agg.designCosts + agg.buildingSiteManagement,
    maintenance.undiscounted.map((cost, year) => cost + energy.heating.nominal[year]
      + energy.cooling.nominal[year] + energy.dhw.nominal[year]
      + energy.household.nominal[year] - energy.pv.nominal[year]),
  );

  // 8. ASSEMBLE with output rounding (2dp EUR, 4dp rates)
  return {
    engineVersion: ENGINE_VERSION,
    referencePeriod: input.referencePeriod,
    treatedFloorArea: input.treatedFloorArea,
    formulaMode: engineConfig.formulaMode,
    methodProfile:
      engineConfig.methodProfile ?? DEFAULT_ENGINE_CONFIG.methodProfile!,
    realInterestRate: roundRate(rr),

    heatingCosts: roundYearlyCosts(energy.heating),
    coolingCosts: roundYearlyCosts(energy.cooling),
    dhwCosts: roundYearlyCosts(energy.dhw),
    householdCosts: roundYearlyCosts(energy.household),
    pvProduction: roundYearlyCosts(energy.pv),

    maintenanceElements: maintenance.elements.map(roundCurrency),
    maintenanceServices: maintenance.services.map(roundCurrency),
    maintenanceTotal: maintenance.total.map(roundCurrency),
    maintenanceCumulated: maintenance.totalCumulated.map(roundCurrency),

    totalMaterials: roundCurrency(agg.totalMaterials),
    totalLabor: roundCurrency(agg.totalLabor),
    totalConstruction: roundCurrency(agg.totalConstruction),
    constructionByCategory: Object.fromEntries(
      Object.entries(agg.constructionByCategory).map(([k, v]) => [
        k,
        roundCurrency(v),
      ]),
    ),

    nonConstructionCosts: roundCurrency(agg.nonConstructionCosts),
    designCosts: roundCurrency(agg.designCosts),
    buildingSiteManagement: roundCurrency(agg.buildingSiteManagement),

    energyConsumed: roundCurrency(agg.energyConsumed),
    energyProduced: roundCurrency(agg.energyProduced),
    maintenanceAtRefPeriod: roundCurrency(maintenance.totalMaintenance),
    operationAndMaintenance: roundCurrency(agg.operationAndMaintenance),

    lcc: roundCurrency(agg.lcc),
    wlc: roundCurrency(agg.wlc),

    residualValue: roundCurrency(residual.totalResidualValue),
    lccNetResidual: roundCurrency(lccNetResidual),

    income: income
      ? {
          netAnnualIncome: roundCurrency(income.netAnnualIncome),
          simplePaybackYears:
            income.simplePaybackYears !== null
              ? roundRate(income.simplePaybackYears)
              : null,
          npvIncomeStream: roundCurrency(income.npvIncomeStream),
          netPresentValue: roundCurrency(income.netPresentValue),
        }
      : null,

    kpiDesignOverInvestmentCost:
      agg.kpiDesignOverInvestmentCost !== null
        ? roundRate(agg.kpiDesignOverInvestmentCost)
        : null,
    kpiConstructionOverInvestmentCost:
      agg.kpiConstructionOverInvestmentCost !== null
        ? roundRate(agg.kpiConstructionOverInvestmentCost)
        : null,
    kpiLaborOverInvestmentCost:
      agg.kpiLaborOverInvestmentCost !== null
        ? roundRate(agg.kpiLaborOverInvestmentCost)
        : null,
    kpiOMOverInvestmentCost:
      agg.kpiOMOverInvestmentCost !== null
        ? roundRate(agg.kpiOMOverInvestmentCost)
        : null,
    kpiLCCPerM2:
      agg.kpiLCCPerM2 !== null ? roundCurrency(agg.kpiLCCPerM2) : null,
    kpiWLCPerM2:
      agg.kpiWLCPerM2 !== null ? roundCurrency(agg.kpiWLCPerM2) : null,
  };
}
