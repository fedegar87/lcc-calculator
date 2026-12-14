import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { calculateLCC } from "@/engine";
import { buildExcelWorkbook } from "@/server/export/excel-workbook";
import { BUGFIXED_CONFIG, baseInput } from "../engine/helpers";

describe("Excel workbook export", () => {
  it("writes one row per analysis year for energy and maintenance", async () => {
    const result = calculateLCC(baseInput(), BUGFIXED_CONFIG);
    const buffer = await buildExcelWorkbook(
      result,
      { name: "Fixture", city: null },
      { label: "BASE" },
    );

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);

    const energy = workbook.getWorksheet("Energy");
    const maintenance = workbook.getWorksheet("Maintenance");

    const summary = workbook.getWorksheet("Summary")!;
    const metrics = new Map<string, ExcelJS.CellValue>();
    summary.eachRow(row => metrics.set(String(row.getCell(1).value), row.getCell(2).value));
    expect(metrics.get("LCC")).toBe(result.lcc);
    expect(metrics.get("Engine Version")).toBe(result.engineVersion);
    expect(metrics.get("Calculation scope")).toContain("disposal");
    expect(energy!.getCell("G41").value as number).toBeCloseTo(result.energyConsumed - result.energyProduced, 1);
    expect(maintenance!.getCell("E41").value).toBe(result.maintenanceAtRefPeriod);
    expect(energy).toBeDefined();
    expect(maintenance).toBeDefined();
    expect(energy!.rowCount).toBe(41);
    expect(maintenance!.rowCount).toBe(41);
    expect(energy!.getRow(2).getCell(1).value).toBe(1);
    expect(maintenance!.getRow(2).getCell(1).value).toBe(1);
    expect(energy!.getRow(41).getCell(1).value).toBe(40);
    expect(maintenance!.getRow(41).getCell(1).value).toBe(40);
  });
});
