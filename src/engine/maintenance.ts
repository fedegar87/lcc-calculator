// MNT-001 through MNT-004, MNT-BUG-001, CAL-005..008: Maintenance cost calculations

import type { VariantInput, EngineConfig } from './types';
import { serviceSchedule } from './replacements';
import { getBuildingElementConstructionBase } from './construction';
import { computeDiscountFactors, computeRealInterestRate } from './discount';

export interface MaintenanceCostResult {
  undiscounted: number[]; // Year-end payments before discounting, including renewals
  elements: number[]; // MNT-001: building element maintenance per year
  elementsCumulated: number[]; // MNT-002: cumulated
  services: number[]; // MNT-003 + MNT-004: building service maintenance per year (includes replacements)
  servicesCumulated: number[]; // cumulated services
  total: number[]; // elements + services per year
  totalCumulated: number[]; // cumulated total
  // CAL-005..008 values at referencePeriod
  totalMaintenanceElements: number; // CAL-005
  totalMaintenanceServices: number; // CAL-006
  totalMaintenance: number; // CAL-007
  maintenanceCostPerM2: number; // CAL-008 (0 if area=0)
}

/**
 * Base-year costs use the real discount rate. The replica preserves workbook discounting.
 */
export function computeMaintenanceCosts(
  input: VariantInput,
  config: EngineConfig,
): MaintenanceCostResult {
  const { referencePeriod, interestRate, treatedFloorArea } = input;
  const n = referencePeriod;
  const rate = config.formulaMode === 'excel_replica'
    ? interestRate : computeRealInterestRate(interestRate, input.inflationRate);
  const interestDiscountFactors = computeDiscountFactors(
    rate,
    Math.max(n, 9),
  );

  // --- MNT-001, MNT-002: Building element maintenance ---
  const elementConstruction = getBuildingElementConstructionBase(
    input.costItems,
    config.formulaMode,
  );

  const elements = new Array<number>(n + 1);
  const annualElements = elementConstruction * input.buildingElementMaintenancePercent;
  const undiscounted = new Array<number>(n + 1).fill(annualElements);
  undiscounted[0] = 0;
  const elementsCumulated = new Array<number>(n + 1);
  elements[0] = 0;
  elementsCumulated[0] = 0;

  for (let year = 1; year <= n; year++) {
    elements[year] = annualElements * interestDiscountFactors[year];
    // MNT-002: running sum
    elementsCumulated[year] = elementsCumulated[year - 1] + elements[year];
  }

  // --- MNT-003, MNT-004: Building service maintenance ---
  const services = new Array<number>(n + 1).fill(0);
  const servicesCumulated = new Array<number>(n + 1);
  servicesCumulated[0] = 0;

  const serviceComponents = [...input.serviceComponents].sort((a, b) => {
    if (a.replicaOrder != null || b.replicaOrder != null) {
      return (a.replicaOrder ?? Number.MAX_SAFE_INTEGER) -
        (b.replicaOrder ?? Number.MAX_SAFE_INTEGER);
    }

    const nameCompare = a.name.localeCompare(b.name);
    if (nameCompare !== 0) return nameCompare;

    if (a.en15459ComponentIndex !== b.en15459ComponentIndex) {
      return a.en15459ComponentIndex - b.en15459ComponentIndex;
    }

    return a.constructionCost - b.constructionCost;
  });
  const replicaBuggedComponent =
    serviceComponents.length > 0
      ? serviceComponents[serviceComponents.length - 1]
      : null;

  for (const sc of serviceComponents) {
    const { life, annualRate, lastInstallation } = serviceSchedule(sc, n, config);

    for (let year = 1; year <= n; year++) {
      const isReplacementYear =
        year <= lastInstallation && year % life === 0;
      const payment = sc.constructionCost * (isReplacementYear ? 1 : annualRate);
      undiscounted[year] += payment;

      if (isReplacementYear) {
        // MNT-004: Replacement - charge full construction cost
        let exponent = year;

        // MNT-BUG-001: In excel_replica mode, last service component uses exponent 9
        // Excel bug: Maintenance!I62 uses column I header (year 9) instead of actual year
        if (
          config.formulaMode === 'excel_replica' &&
          replicaBuggedComponent === sc
        ) {
          exponent = 9;
        }

        services[year] += payment * interestDiscountFactors[exponent];
      } else {
        // MNT-003: Annual maintenance
        services[year] +=
          payment * interestDiscountFactors[year];
      }
    }
  }

  // Cumulate services
  for (let year = 1; year <= n; year++) {
    servicesCumulated[year] = servicesCumulated[year - 1] + services[year];
  }

  // --- Totals ---
  const total = new Array<number>(n + 1);
  const totalCumulated = new Array<number>(n + 1);
  total[0] = 0;
  totalCumulated[0] = 0;

  for (let year = 1; year <= n; year++) {
    total[year] = elements[year] + services[year];
    totalCumulated[year] = totalCumulated[year - 1] + total[year];
  }

  // CAL-005..008
  const totalMaintenanceElements = elementsCumulated[n];
  const totalMaintenanceServices = servicesCumulated[n];
  const totalMaintenance = totalMaintenanceElements + totalMaintenanceServices;
  const maintenanceCostPerM2 =
    treatedFloorArea > 0 ? totalMaintenance / treatedFloorArea : 0;

  return {
    undiscounted,
    elements,
    elementsCumulated,
    services,
    servicesCumulated,
    total,
    totalCumulated,
    totalMaintenanceElements,
    totalMaintenanceServices,
    totalMaintenance,
    maintenanceCostPerM2,
  };
}
