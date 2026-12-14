import { expect, it } from 'vitest';
import { calculateLCC } from '@/engine';
import { computeIncome } from '@/engine/income';
import { runDSA } from '@/engine/sensitivity';
import { buildVariantInput } from '@/server/trpc/routers/_shared';
import { baseInput } from './helpers';

function fourYearProject() {
  const input = buildVariantInput({
    boundaryCondition: { referencePeriod: 4, interestRate: 0.0506, inflationRate: 0.02,
      energyPrices: [{ index: 12, name: 'Grid', pricePerKwh: 1, annualIncrease: 0 }] },
    geometry: { treatedFloorArea: 10 },
    energyInputs: [{ endUse: 'HEATING_1', energySourceIndex: 12, specificConsumption: 10 },
      { endUse: 'PV_PRODUCTION', energySourceIndex: 13, pvProductionKwh: 0 }],
    costItems: [{ category: 'A1_ROOFS', materialCostAgg: 700 }, { category: 'B1_HEATING', materialCostAgg: 300 }],
    serviceComponents: [{ name: 'Unit', en15459ComponentIndex: 1, constructionCost: 300 }],
    maintenanceConfig: { buildingElementMaintenancePercent: 20 / 700 },
    designCosts: [], wlcInput: { landCostMode: 'TOTAL_COST', landCostTotal: 50 },
  });
  input.serviceComponents[0].lifespanOverride = 3;
  input.serviceComponents[0].maintenancePctOverride = 0;
  return input;
}

it('reconciles DB-shaped inputs to independent nominal cash flows and a terminal credit', () => {
  const result = calculateLCC(fourYearProject());
  // Capital 1000 today, operation 120 in each year, plus replacement 300 in year 3.
  const gross = [1000, 120, 120, 420, 120].reduce((pv, payment, year) =>
    pv + payment * 1.02 ** year / 1.0506 ** year, 0);
  expect(result.lcc).toBeCloseTo(gross, 2);
  expect(result.realInterestRate).toBe(0.03);
  expect(result.residualValue).toBeCloseTo(200 / 1.03 ** 4, 2);
  expect(result.lccNetResidual).toBeCloseTo(gross - 200 / 1.03 ** 4, 2);
  expect(result.wlc).toBeCloseTo(gross + 50, 2);
  expect(result.kpiLCCPerM2).toBeCloseTo(gross / 10, 2);
});

it.each([1, 2, 3, 4, 7, 40, 100])('matches a dated list of renewal events at horizon %i', horizon => {
  const input = fourYearProject();
  input.referencePeriod = horizon;
  const r = calculateLCC(input);
  let installed = 0;
  let replacementPV = 0;
  for (let t = 3; t < horizon; t += 3) {
    installed = t;
    replacementPV += 300 / 1.03 ** t;
  }
  expect(r.maintenanceServices.reduce((a,b) => a+b, 0)).toBeCloseTo(replacementPV, 0);
  expect(r.residualValue).toBeCloseTo(100 * (installed + 3 - horizon) / 1.03 ** horizon, 2);
});

it('does not credit a component after its last funded renewal has expired', () => {
  const input = fourYearProject();
  input.referencePeriod = 9;
  const r = calculateLCC(input, { formulaMode: 'excel_bugfixed', maxReplacementCycles: 1 });
  expect(r.residualValue).toBe(0);
  expect(r.maintenanceServices[6]).toBe(0);
});

it('values gross demand and a weighted PV credit consistently with metered imports and exports', () => {
  const input = fourYearProject();
  input.referencePeriod = 1;
  input.interestRate = input.inflationRate;
  input.energyPrices[0].pricePerKwh = 0.30;
  input.energyPrices.push({index: 13, name: 'PV', pricePerKwh: (30 * 0.30 + 50 * 0.08) / 80, annualIncrease: 0});
  input.energyInputs[1].pvProductionKwh = 80;
  const gross = calculateLCC(input);
  expect(gross.energyConsumed - gross.energyProduced).toBe(17);
  input.energyInputs[0].specificConsumption = 7;
  input.energyPrices[1].pricePerKwh = 0.08;
  input.energyInputs[1].pvProductionKwh = 50;
  expect(calculateLCC(input).lcc).toBe(gross.lcc);
});

it('flags missing floor area for specific demand and ambiguous source prices', () => {
  const input = fourYearProject();
  input.treatedFloorArea = 0;
  expect(() => calculateLCC(input)).toThrow(/area-based/);
  input.treatedFloorArea = 10;
  input.energyPrices.push({...input.energyPrices[0]});
  expect(() => calculateLCC(input)).toThrow(/Duplicate energy price/);
});

it('measures first recovery of investment after all operating payments', () => {
  const receipts = { rents: [], otherIncomes: [{amount: 100, taxes: 0}] };
  expect(computeIncome(receipts, 300, 0, 150, [0,80,10,5])?.simplePaybackYears).toBe(3);
  expect(computeIncome(receipts, 300, 0, 150, [0,80,10])?.simplePaybackYears).toBeNull();
});

it('rejects relative sensitivity with zero output as denominator', () => {
  const input = baseInput();
  input.costItems = []; input.serviceComponents = []; input.energyInputs = [];
  input.wlcInput.designCostsTotal = 0; input.wlcInput.siteManagementCostsTotal = 0;
  expect(() => runDSA(input, {parameters: ['interestRate'], outputs: ['lcc'], delta: 0.1})).toThrow(/zero baseline/);
});
