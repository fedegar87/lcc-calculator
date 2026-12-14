import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "../init";
import type { Prisma } from "@/generated/prisma/client";
import { lockVariant, notFound, projectScope, requireEditableVariant } from "../middleware/auth";
import { amount, id, optionalAmount } from "./_input";
import { d, resolveDetailCost } from "./_shared";

const COST_CATEGORY_VALUES = [
  "A1_ROOFS",
  "A2_FACADES",
  "A3_FLOORS",
  "A4_WALLS",
  "A5_WINDOWS",
  "A6_SHADING",
  "A7_DOORS",
  "A8_INTERNAL",
  "A9_STRUCTURE",
  "A10_OTHER",
  "B1_HEATING",
  "B2_COOLING",
  "B3_VENTILATION",
  "B4_HVAC_COMBINED",
  "B5_ELECTRICAL",
  "B6_HYDRAULIC",
  "C1_SOLAR_THERMAL",
  "C2_PV",
  "C3_OTHER_RES",
  "D1_FURNISHINGS",
  "E1_OUTDOOR",
] as const;

async function recomputeCostItemAggregates(tx: Prisma.TransactionClient, costItemId: string) {
  const details = await tx.costItemDetail.findMany({ where: { costItemId } });
  const materialCostAgg = details.reduce((sum, row) => sum + resolveDetailCost(row), 0);
  const laborCostAgg = details.reduce((sum, row) => sum + d(row.laborCost), 0);
  const otherCostAgg = details.reduce((sum, row) => sum + d(row.otherCost), 0);
  if (![materialCostAgg, laborCostAgg, otherCostAgg].every((v) => amount.safeParse(v).success)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Category totals exceed the storage limit." });
  }
  await tx.costItem.update({
    where: { id: costItemId },
    data: { materialCostAgg, laborCostAgg, otherCostAgg },
  });
}

function serializeDetail<T extends {
  area: unknown; materialCost: unknown; unitPrice: unknown; laborCost: unknown; otherCost: unknown;
}>(detail: T) {
  return {
    ...detail,
    area: d(detail.area),
    materialCost: d(detail.materialCost),
    unitPrice: d(detail.unitPrice),
    laborCost: d(detail.laborCost),
    otherCost: d(detail.otherCost),
  };
}

export const costItemRouter = createTRPCRouter({
  listByVariant: protectedProcedure
    .input(z.object({ variantId: id }))
    .query(async ({ ctx, input }) => {
      const items = await ctx.db.costItem.findMany({
        where: {
          variantId: input.variantId,
          variant: { project: projectScope(ctx.user.id, "read") },
        },
        include: { details: { orderBy: [{ layerOrder: "asc" }, { id: "asc" }] } },
        orderBy: [{ category: "asc" }, { id: "asc" }],
      });
      return items.map((item) => ({
        ...item,
        materialCostAgg: d(item.materialCostAgg),
        laborCostAgg: d(item.laborCostAgg),
        otherCostAgg: d(item.otherCostAgg),
        details: item.details.map(serializeDetail),
      }));
    }),

  upsert: protectedProcedure
    .input(z.object({
      variantId: id,
      category: z.enum(COST_CATEGORY_VALUES),
      subcategory: z.string().max(200).optional(),
      description: z.string().max(500).optional(),
      materialCostAgg: optionalAmount,
      laborCostAgg: optionalAmount,
      otherCostAgg: optionalAmount,
    }))
    .mutation(async ({ ctx, input }) => ctx.db.$transaction(async (tx) => {
      const { variantId, category, ...data } = input;
      await requireEditableVariant(tx, variantId, ctx.user.id);
      await lockVariant(tx, variantId);
      const rows = await tx.costItem.findMany({
        where: { variantId, category },
        select: { id: true, _count: { select: { details: true } } },
        take: 2,
      });
      if (rows.length > 1) {
        throw new TRPCError({ code: "CONFLICT", message: "Resolve duplicate category rows first." });
      }
      const existing = rows[0];
      if (existing?._count.details && (
        data.materialCostAgg !== undefined || data.laborCostAgg !== undefined ||
        data.otherCostAgg !== undefined
      )) {
        throw new TRPCError({ code: "CONFLICT", message: "Edit the individual detail rows instead." });
      }
      const item = existing
        ? await tx.costItem.update({ where: { id: existing.id }, data })
        : await tx.costItem.create({ data: { variantId, category, ...data } });
      return {
        ...item,
        materialCostAgg: d(item.materialCostAgg),
        laborCostAgg: d(item.laborCostAgg),
        otherCostAgg: d(item.otherCostAgg),
      };
    })),

  upsertDetail: protectedProcedure
    .input(z.object({
      costItemId: id,
      detailId: id.optional(),
      layerOrder: z.int32().min(0).optional(),
      description: z.string().max(500).optional(),
      area: optionalAmount,
      materialCost: optionalAmount,
      unitPrice: amount.max(999_999.9999).nullish(),
      laborCost: optionalAmount,
      otherCost: optionalAmount,
    }))
    .mutation(async ({ ctx, input }) => ctx.db.$transaction(async (tx) => {
      const { costItemId, detailId, ...data } = input;
      const item = await tx.costItem.findUnique({
        where: { id: costItemId, variant: { project: projectScope(ctx.user.id, "write") } },
        select: { variantId: true },
      });
      if (!item) notFound();
      await lockVariant(tx, item.variantId);
      let detail;
      if (detailId) {
        [detail] = await tx.costItemDetail.updateManyAndReturn({
          where: { id: detailId, costItemId },
          data,
        });
        if (!detail) notFound();
      } else {
        const count = await tx.costItemDetail.count({ where: { costItemId } });
        if (count >= 250) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Too many rows in this category." });
        }
        detail = await tx.costItemDetail.create({ data: { costItemId, ...data } });
      }
      await recomputeCostItemAggregates(tx, costItemId);
      return serializeDetail(detail);
    })),

  deleteDetail: protectedProcedure
    .input(z.object({ detailId: id }))
    .mutation(async ({ ctx, input }) => ctx.db.$transaction(async (tx) => {
      const detail = await tx.costItemDetail.findUnique({
        where: {
          id: input.detailId,
          costItem: { variant: { project: projectScope(ctx.user.id, "write") } },
        },
        select: { costItemId: true, costItem: { select: { variantId: true } } },
      });
      if (!detail) notFound();
      await lockVariant(tx, detail.costItem.variantId);
      await tx.costItemDetail.delete({
        where: { id: input.detailId, costItemId: detail.costItemId },
      });
      await recomputeCostItemAggregates(tx, detail.costItemId);
      return { success: true };
    })),
});
