import type { LCCResult } from "@/engine";

export function comparable(results: LCCResult[]) {
  return results.length >= 2 && results.every(r =>
    r.totalConstruction > 0 && r.treatedFloorArea > 0 &&
    r.treatedFloorArea === results[0].treatedFloorArea &&
    r.referencePeriod === results[0].referencePeriod
  );
}

export function resultCsv(r: LCCResult) {
  const rows: [string, number | string][] = [
    ["LCC", r.lcc], ["WLC", r.wlc], ["Design costs", r.designCosts],
    ["Construction", r.totalConstruction], ["Site management", r.buildingSiteManagement],
    ["Operation and maintenance", r.operationAndMaintenance],
    ["Non-construction", r.nonConstructionCosts],
    ["Energy purchased", r.energyConsumed], ["PV credit", -r.energyProduced],
    ["Maintenance and renewals", r.maintenanceAtRefPeriod],
    ["Service residual value", r.residualValue], ["LCC net of residual", r.lccNetResidual],
    ["Study period (years)", r.referencePeriod], ["Treated floor area (m2)", r.treatedFloorArea],
    ["Engine version", r.engineVersion], ["Method profile", r.methodProfile],
  ];
  if (r.income) {
    rows.push(
      ["Net annual income", r.income.netAnnualIncome],
      ["Present value of receipts", r.income.npvIncomeStream],
      ["Net present value", r.income.netPresentValue],
      ["Simple payback (years)", r.income.simplePaybackYears ?? "Not recovered"]
    );
  }
  return ["Metric,Amount", ...rows.map(([key, value]) => `"${key}","${value}"`)].join("\r\n");
}
