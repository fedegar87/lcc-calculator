import { getEN15459Component } from './constants';
import type { EngineConfig, ServiceComponentInput } from './types';

/** Components are new at year zero. Only renew for service inside the horizon. */
export function serviceSchedule(sc: ServiceComponentInput, years: number, config: EngineConfig) {
  const component = getEN15459Component(sc.en15459ComponentIndex);
  const life = sc.lifespanOverride ?? component?.lifespanAvg ?? 0;
  const annualRate = sc.maintenancePctOverride ?? component?.maintenancePctAvg ?? 0;
  const replica = config.formulaMode === 'excel_replica';
  const limit = replica ? 3 : config.maxReplacementCycles ?? Infinity;
  const cycles = life > 0 ? Math.min(limit, Math.floor((replica ? years : years - 1) / life)) : 0;
  return { life, annualRate, lastInstallation: cycles * life };
}
