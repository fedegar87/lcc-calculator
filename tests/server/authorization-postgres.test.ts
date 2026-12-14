import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { SAMPLE_PROJECT_ID } from "@/server/demo/ensure-public-preview-projects";
import { appRouter } from "@/server/trpc/router";
import type { createTRPCContext } from "@/server/trpc/init";

// Authentication is injected directly. Use only a separately configured migrated test database.
vi.mock("@/lib/auth", () => ({ auth: {} }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
// Exercise the export authorization and persistence paths independently of rendering.
vi.mock("@/server/export/chart-renderer", () => ({}));
vi.mock("@/server/export/pdf-document", () => ({}));
vi.mock("@react-pdf/renderer", () => ({}));
vi.mock("@/server/export/excel-workbook", () => ({ buildExcelWorkbook: () => Buffer.from("ok") }));

const url = process.env.LCC_TEST_DATABASE_URL;
type Context = Awaited<ReturnType<typeof createTRPCContext>>;

it.skipIf(!url)("isolates guest projects, child rows, exports and runs in PostgreSQL", async () => {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 1 }) });
  const users = ["owner", "other", "viewer", "editor"].map((name) => {
    const id = randomUUID();
    return { id, name, email: `${id}@lcczero.invalid`, isAnonymous: true };
  });
  const [owner, other, viewer, editor] = users.map((user) =>
    appRouter.createCaller({ db, user, session: { user } } as Context));
  const missing = { code: "NOT_FOUND" };
  try {
    await db.user.createMany({ data: users });
    const project = await owner.project.create({ name: "One" });
    const second = await other.project.create({ name: "Two" });
    const projectId = project.id;
    const variantId = project.variants[0].id;
    const selection = { projectId, variantId };
    const otherVariant = second.variants[0].id;
    const projects = await other.project.list();
    expect(projects.some(({ id }) => id === projectId)).toBe(false);
    expect(projects.some(({ id }) => id === second.id)).toBe(true);
    await expect(other.project.getById({ projectId })).rejects.toMatchObject(missing);
    await expect(other.project.update({ projectId, name: "Wrong" })).rejects.toMatchObject(missing);
    await expect(other.project.addVariant({ projectId, label: "VARIANT_1" })).rejects.toMatchObject(missing);
    await expect(other.project.cloneVariant({
      projectId: second.id, sourceVariantId: variantId, label: "VARIANT_1",
    })).rejects.toMatchObject(missing);
    await expect(other.variant.getById({ variantId })).rejects.toMatchObject(missing);
    await expect(other.variant.upsertGeometry({ variantId, treatedFloorArea: 10 })).rejects.toMatchObject(missing);
    await expect(other.calculation.calculate(selection)).rejects.toMatchObject(missing);
    await expect(other.export.generatePdf(selection)).rejects.toMatchObject(missing);
    await expect(other.export.generateExcel(selection)).rejects.toMatchObject(missing);
    await expect(other.sensitivity.listParameters({ variantId })).rejects.toMatchObject(missing);

    const cost = await owner.costItem.upsert({ variantId, category: "A1_ROOFS" });
    const detail = await owner.costItem.upsertDetail({
      costItemId: cost.id, materialCost: 10, laborCost: 4, otherCost: 6,
    });
    // The row and recomputed totals must roll back together on numeric overflow.
    await expect(owner.costItem.upsertDetail({
      costItemId: cost.id, materialCost: 999_999_999_999.99,
    })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(owner.costItem.listByVariant({ variantId })).resolves.toMatchObject([{
      materialCostAgg: 10, laborCostAgg: 4, otherCostAgg: 6, details: [{ id: detail.id }],
    }]);
    await expect(owner.costItem.upsert({
      variantId, category: "A1_ROOFS", materialCostAgg: 500,
    })).rejects.toMatchObject({ code: "CONFLICT" });
    const otherCost = await other.costItem.upsert({ variantId: otherVariant, category: "A1_ROOFS" });
    await expect(other.costItem.listByVariant({ variantId })).resolves.toEqual([]);
    await expect(other.costItem.upsertDetail({
      costItemId: otherCost.id, detailId: detail.id, materialCost: 500,
    })).rejects.toMatchObject(missing);
    await expect(other.costItem.deleteDetail({ detailId: detail.id })).rejects.toMatchObject(missing);

    const component = await owner.variant.upsertServiceComponent({
      variantId, name: "System", constructionCost: 0, en15459ComponentIndex: 1,
    });
    await expect(other.variant.upsertServiceComponent({
      variantId: otherVariant, componentId: component.id,
      name: "Other", constructionCost: 100, en15459ComponentIndex: 1,
    })).rejects.toMatchObject(missing);
    await expect(other.variant.deleteServiceComponent({ componentId: component.id })).rejects.toMatchObject(missing);
    await expect(owner.calculation.calculate(selection)).resolves.toMatchObject({ totalConstruction: 20 });

    await db.projectMember.createMany({ data: [
      { projectId, userId: users[2].id, role: "VIEWER" },
      { projectId, userId: users[3].id, role: "EDITOR" },
    ] });
    const viewed = await viewer.project.getById({ projectId });
    expect(viewed.canEdit).toBe(false);
    expect(viewed).not.toHaveProperty("members");
    await expect(viewer.variant.upsertGeometry({ variantId, treatedFloorArea: 60 })).rejects.toMatchObject(missing);
    await expect(editor.variant.upsertGeometry({ variantId, treatedFloorArea: 50 }))
      .resolves.toMatchObject({ treatedFloorArea: 50 });
    await expect(viewer.calculation.calculate(selection)).resolves.toMatchObject({ treatedFloorArea: 50 });
    await expect(viewer.export.generateExcel(selection)).resolves.toMatchObject({ data: "b2s=" });
    expect(await db.exportRecord.count({ where: { projectId } })).toBe(0);
    await expect(owner.export.generateExcel(selection)).resolves.toMatchObject({ data: "b2s=" });
    expect(await db.exportRecord.count({ where: { projectId } })).toBe(1);

    const run = await owner.sensitivity.runDSA({ variantId, parameters: ["interestRate"], outputs: ["lcc"] });
    expect(run.id).toBeTruthy();
    await expect(owner.sensitivity.getRun({ runId: run.id! })).resolves.toMatchObject({
      config: { input: { treatedFloorArea: 50 } },
    });
    await expect(editor.sensitivity.getRun({ runId: run.id! })).rejects.toMatchObject(missing);
    await expect(other.sensitivity.listRuns({ variantId })).resolves.toEqual([]);

    const sharedRun = await editor.sensitivity.runDSA({
      variantId, parameters: ["interestRate"], outputs: ["lcc"],
    });
    await expect(editor.sensitivity.listRuns({ variantId })).resolves.toMatchObject([{ id: sharedRun.id }]);
    await db.projectMember.delete({
      where: { projectId_userId: { projectId, userId: users[3].id } },
    });
    await expect(editor.sensitivity.getRun({ runId: sharedRun.id! })).rejects.toMatchObject(missing);
    await expect(editor.sensitivity.listRuns({ variantId })).resolves.toEqual([]);
    await expect(editor.variant.upsertGeometry({ variantId, treatedFloorArea: 99 })).rejects.toMatchObject(missing);

    const demo = await other.project.getById({ projectId: SAMPLE_PROJECT_ID });
    expect(demo).toMatchObject({ isSample: true, canEdit: false });
    expect(demo.variants).toHaveLength(3);
    await expect(owner.variant.upsertGeometry({ variantId: demo.variants[0].id, treatedFloorArea: 1 }))
      .rejects.toMatchObject(missing);
    await expect(owner.export.generateExcel({ projectId, variantId: demo.variants[0].id }))
      .rejects.toMatchObject(missing);
  } finally {
    const ids = users.map(({ id }) => id);
    try {
      await db.project.deleteMany({ where: { userId: { in: ids } } });
      await db.user.deleteMany({ where: { id: { in: ids } } });
    } finally {
      await db.$disconnect();
    }
  }
}, 30_000);
