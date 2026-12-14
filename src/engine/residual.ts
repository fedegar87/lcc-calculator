// RES-001: Discounted remaining service value

import { DEFAULT_ENGINE_CONFIG, type EngineConfig, type ServiceComponentInput } from './types';
import { serviceSchedule } from './replacements';
import { computeDiscountFactors } from './discount';

export interface ResidualValueResult {
  totalResidualValue: number;
  componentResiduals: { name: string; residual: number }[];
}

/**
 * RES-001: Compute residual value for building service components.
 * Credit the remaining fraction of the last funded installation of each registered service.
 */
export function computeResidualValue(
  serviceComponents: ServiceComponentInput[],
  referencePeriod: number,
  realRate: number,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): ResidualValueResult {
  const componentResiduals: { name: string; residual: number }[] = [];
  let totalResidualValue = 0;
  const discountFactor = computeDiscountFactors(realRate, referencePeriod)[
    referencePeriod
  ];

  for (const sc of serviceComponents) {
    const { life: lifespan, lastInstallation } = serviceSchedule(sc, referencePeriod, config);

    if (lifespan <= 0) {
      componentResiduals.push({ name: sc.name, residual: 0 });
      continue;
    }

    const remainingLife = lifespan - (referencePeriod - lastInstallation);
    const fraction = Math.max(0, remainingLife / lifespan);
    const residual = sc.constructionCost * fraction * discountFactor;

    componentResiduals.push({ name: sc.name, residual });
    totalResidualValue += residual;
  }

  return { totalResidualValue, componentResiduals };
}
