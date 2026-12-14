import { describe, expect, it, vi } from "vitest";
import { appRouter } from "@/server/trpc/router";
import type { createTRPCContext } from "@/server/trpc/init";
import { SAMPLE_PROJECT_ID, SAMPLE_USER_ID } from "@/server/demo/ensure-public-preview-projects";
import { projectPermissions, projectScope } from "@/server/trpc/middleware/auth";

// No HTTP, real cookies or database connection. Inspect the predicates received by Prisma.
vi.mock("@/lib/auth", () => ({ auth: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/server/export/chart-renderer", () => ({}));
vi.mock("@/server/export/pdf-document", () => ({}));
vi.mock("@react-pdf/renderer", () => ({}));
vi.mock("@/server/export/excel-workbook", () => ({ buildExcelWorkbook: () => Buffer.from("ok") }));

type Context = Awaited<ReturnType<typeof createTRPCContext>>;

function caller(db: object, userId: string | null = "guest") {
  return appRouter.createCaller({
    db, user: userId ? { id: userId, isAnonymous: true } : null,
    session: userId ? { user: { id: userId } } : null,
  } as Context);
}

const sample = { id: SAMPLE_PROJECT_ID, userId: SAMPLE_USER_ID };
const read = {
  OR: [sample, { userId: "guest" }, { members: { some: { userId: "guest" } } }],
};
const write = {
  OR: [
    { userId: "guest" },
    { members: { some: { userId: "guest", role: { in: ["OWNER", "EDITOR"] } } } },
  ],
  NOT: sample,
};
const selection = { variantId: "v", projectId: "p" };
const scenario = {
  ...selection, parameters: ["interestRate", "buildingElementMaintenancePercent"],
  outputs: ["lcc"] as ["lcc"],
};

describe("project isolation", () => {
  it("limits the read exception to one sample and rejects missing or system sessions", async () => {
    expect(projectScope("guest", "read")).toEqual(read);
    expect(projectScope("guest", "write")).toEqual(write);
    for (const user of [null, SAMPLE_USER_ID]) {
      await expect(caller({}, user).project.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    }
  });

  it("keeps viewer projects and public examples read-only", () => {
    const project = { id: "p", userId: "owner", members: [] };
    expect(projectPermissions(project, "owner").canEdit).toBe(true);
    for (const role of ["VIEWER", "EDITOR", "OWNER"]) {
      expect(projectPermissions({ ...project, members: [{ role }] }, "guest").canEdit)
        .toBe(role !== "VIEWER");
      expect(projectPermissions({ ...sample, members: [{ role }] }, "guest"))
        .toEqual({ isSample: true, canEdit: false });
    }
  });

  it("shares the per-user analysis and export limit and resets it after a minute", async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    try {
      const db = { variant: { findUnique: vi.fn().mockResolvedValue(null) } };
      const api = caller(db, "limited");
      for (let count = 0; count < 12; count++) {
        await expect(api.sensitivity.runDSA(scenario)).rejects.toMatchObject({ code: "NOT_FOUND" });
      }
      await expect(api.export.generateExcel(selection)).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(db.variant.findUnique).toHaveBeenCalledTimes(12);
      await expect(caller(db, "separate").export.generateExcel(selection))
        .rejects.toMatchObject({ code: "NOT_FOUND" });
      clock.mockReturnValue(now + 60_000);
      await expect(api.export.generateExcel(selection)).rejects.toMatchObject({ code: "NOT_FOUND" });
    } finally {
      clock.mockRestore();
    }
  });

  it("scopes every calculation, export and sensitivity load to the session and selected project", async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    const api = caller({ variant: { findUnique } });
    for (const operation of [
      () => api.variant.getById({ variantId: "v" }),
      () => api.calculation.calculate(selection),
      () => api.export.generateExcel(selection),
      () => api.export.generatePdf(selection),
      () => api.sensitivity.listParameters(selection),
      () => api.sensitivity.runDSA(scenario),
      () => api.sensitivity.runEE(scenario),
    ]) {
      await expect(operation()).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect(findUnique).toHaveBeenLastCalledWith(expect.objectContaining({
        where: expect.objectContaining({ id: "v", project: read }),
      }));
    }
    expect(findUnique.mock.calls.slice(1).every(([args]) => args.where.projectId === "p")).toBe(true);
  });

  it("does not write exports or analysis history for examples", async () => {
    const api = caller({ variant: { findUnique: async () => ({
      id: "v",
      projectId: SAMPLE_PROJECT_ID,
      project: { ...sample, name: "Example", city: null, members: [] },
      label: "BASE",
      geometry: { treatedFloorArea: 10 },
      boundaryCondition: { referencePeriod: 2, interestRate: 0.02, inflationRate: 0.01 },
      costItems: [{ category: "A1_ROOFS", materialCostAgg: 100 }],
      serviceComponents: [], energyInputs: [], designCosts: [],
      maintenanceConfig: { buildingElementMaintenancePercent: 0.01 },
    }) } }, "sample-reader");
    await expect(api.export.generateExcel({ ...selection, projectId: SAMPLE_PROJECT_ID }))
      .resolves.toMatchObject({ data: "b2s=" });
    await expect(api.sensitivity.runDSA({ ...scenario, projectId: SAMPLE_PROJECT_ID }))
      .resolves.toMatchObject({ id: null });
  });

  it("filters both run history endpoints by creator and current project visibility", async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    const findMany = vi.fn().mockResolvedValue([]);
    const api = caller({ sensitivityRun: { findUnique, findMany } });
    await expect(api.sensitivity.getRun({ runId: "r" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(api.sensitivity.listRuns({ variantId: "v" })).resolves.toEqual([]);
    const scope = { createdById: "guest", variant: { project: read }, formulaMode: "EXCEL_BUGFIXED" };
    expect(findUnique).toHaveBeenCalledWith({ where: { ...scope, id: "r" } });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { ...scope, variantId: "v" },
    }));
  });

  it("checks parent and child together before recomputing costs or changing a component", async () => {
    const updateManyAndReturn = vi.fn().mockResolvedValue([]);
    const db = {
      variant: { findUnique: vi.fn().mockResolvedValue({ id: "v" }) },
      serviceComponent: { updateManyAndReturn },
      costItem: { findUnique: vi.fn().mockResolvedValue({ variantId: "v" }) },
      costItemDetail: { updateManyAndReturn },
      $queryRaw: vi.fn(),
    };
    const api = caller({ ...db, $transaction: (fn: (tx: object) => unknown) => fn(db) });
    await expect(api.variant.upsertServiceComponent({
      variantId: "v", componentId: "elsewhere", name: "Test", constructionCost: 1, en15459ComponentIndex: 1,
    })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(db.variant.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "v", project: write },
    }));
    expect(updateManyAndReturn).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { id: "elsewhere", variantId: "v" },
    }));
    await expect(api.costItem.upsertDetail({ costItemId: "c", detailId: "elsewhere", area: 12 }))
      .rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(db.costItem.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "c", variant: { project: write } },
    }));
    expect(updateManyAndReturn).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { id: "elsewhere", costItemId: "c" },
    }));
  });

  it("rejects invalid numbers, duplicates and oversized requests before reading data", async () => {
    const api = caller({}, "validation");
    const price = { index: 3, name: "Gas", pricePerKwh: 0.1, annualIncrease: 0 };
    for (const operation of [
      () => api.variant.upsertGeometry({ variantId: "v", treatedFloorArea: -1 }),
      () => api.variant.upsertBoundaryCondition({ variantId: "v", energyPrices: [price, price] }),
      () => api.variant.upsertBoundaryCondition({ variantId: "v", energyPrices: [{ ...price, pricePerKwh: 1e308 }] }),
      () => api.sensitivity.runEE({ ...scenario, p: 100 }),
      () => api.sensitivity.runEE({ ...scenario, parameters: ["interestRate", "interestRate"] }),
      () => api.sensitivity.runEE({ ...scenario, seed: 2 ** 32 }),
      () => api.sensitivity.runDSA({ ...scenario, outputs: ["lcc", "lcc"] }),
      () => api.calculation.calculate({ ...selection, formulaMode: "excel_replica" as never }),
    ]) {
      await expect(operation()).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
  });
});
