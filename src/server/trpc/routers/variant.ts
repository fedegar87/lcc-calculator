import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "../init";
import { lockVariant, notFound, projectScope, requireEditableVariant } from "../middleware/auth";
import { amount, id, optionalAmount, unique } from "./_input";
import { loadVariant } from "./_load";
import { d, dNullable } from "./_shared";

/** Convert all geometry fields to nullable numbers (null = not provided) */
function serializeGeometry(g: Record<string, unknown> | null) {
  if (!g) return null;
  return {
    id: g.id,
    variantId: g.variantId,
    grossFloorArea: dNullable(g.grossFloorArea),
    netFloorArea: dNullable(g.netFloorArea),
    grossVolume: dNullable(g.grossVolume),
    netVolume: dNullable(g.netVolume),
    unheatedGFA: dNullable(g.unheatedGFA),
    unheatedNFA: dNullable(g.unheatedNFA),
    unheatedGrossVol: dNullable(g.unheatedGrossVol),
    unheatedNetVol: dNullable(g.unheatedNetVol),
    balconiesArea: dNullable(g.balconiesArea),
    otherSurfacesArea: dNullable(g.otherSurfacesArea),
    treatedFloorArea: dNullable(g.treatedFloorArea),
    windowArea: dNullable(g.windowArea),
    totalThermalEnvelope: dNullable(g.totalThermalEnvelope),
    avgUvalueOpaque: dNullable(g.avgUvalueOpaque),
    avgUvalueGlazing: dNullable(g.avgUvalueGlazing),
    avgHeatRecovery: dNullable(g.avgHeatRecovery),
    airTightness: dNullable(g.airTightness),
    pvInstalledCapacity: dNullable(g.pvInstalledCapacity),
    manualDesignConstructionCost: dNullable(g.manualDesignConstructionCost),
  };
}

/** Convert boundary condition fields to plain numbers */
function serializeBoundaryCondition(bc: Record<string, unknown> | null) {
  if (!bc) return null;
  return {
    id: bc.id,
    variantId: bc.variantId,
    stakeholderRole: bc.stakeholderRole,
    referencePeriod: bc.referencePeriod,
    interestRate: d(bc.interestRate),
    inflationRate: d(bc.inflationRate),
    energyPrices: bc.energyPrices,
  };
}

/** Convert WLC input fields to nullable numbers (null = not provided) */
function serializeWLCInput(w: Record<string, unknown> | null) {
  if (!w) return null;
  return {
    id: w.id,
    variantId: w.variantId,
    landCostMode:
      w.landCostMode === "TOTAL_COST" ? "TOTAL_COST" : "UNIT_PRICE",
    landArea: dNullable(w.landArea),
    buildingIndex: dNullable(w.buildingIndex),
    floorHeight: dNullable(w.floorHeight),
    landPrice: dNullable(w.landPrice),
    landCostTotal: dNullable(w.landCostTotal),
    enablingCost1: dNullable(w.enablingCost1),
    enablingCost2: dNullable(w.enablingCost2),
    planningFees1: dNullable(w.planningFees1),
    planningFees2: dNullable(w.planningFees2),
    userSupportPropMgmt: dNullable(w.userSupportPropMgmt),
    userSupportCharges: dNullable(w.userSupportCharges),
    userSupportAdmin: dNullable(w.userSupportAdmin),
    financeCost: dNullable(w.financeCost),
  };
}

/** Convert income input fields to nullable numbers (null = not provided) */
function serializeIncomeInput(inc: Record<string, unknown> | null) {
  if (!inc) return null;
  return {
    id: inc.id,
    variantId: inc.variantId,
    rent1MonthlyPerM2: dNullable(inc.rent1MonthlyPerM2),
    rent1Area: dNullable(inc.rent1Area),
    rent1Taxes: dNullable(inc.rent1Taxes),
    rent2MonthlyPerM2: dNullable(inc.rent2MonthlyPerM2),
    rent2Area: dNullable(inc.rent2Area),
    rent2Taxes: dNullable(inc.rent2Taxes),
    rent3MonthlyPerM2: dNullable(inc.rent3MonthlyPerM2),
    rent3Area: dNullable(inc.rent3Area),
    rent3Taxes: dNullable(inc.rent3Taxes),
    otherIncome1: dNullable(inc.otherIncome1),
    otherIncome1Taxes: dNullable(inc.otherIncome1Taxes),
    otherIncome2: dNullable(inc.otherIncome2),
    otherIncome2Taxes: dNullable(inc.otherIncome2Taxes),
    otherIncome3: dNullable(inc.otherIncome3),
    otherIncome3Taxes: dNullable(inc.otherIncome3Taxes),
    expectedPricePerM2: dNullable(inc.expectedPricePerM2),
  };
}

/** Convert maintenance config to plain numbers */
function serializeMaintenanceConfig(mc: Record<string, unknown> | null) {
  if (!mc) return null;
  return {
    id: mc.id,
    variantId: mc.variantId,
    buildingElementMaintenancePercent: d(mc.buildingElementMaintenancePercent),
  };
}

const END_USE_VALUES = [
  "HEATING_1",
  "HEATING_2",
  "COOLING_1",
  "COOLING_2",
  "DHW_1",
  "DHW_2",
  "HOUSEHOLD_ELECTRICITY",
  "PV_PRODUCTION",
] as const;

const finiteNumber = z.number().finite();
const thermalValue = amount.max(9999.9999).nullish();
const energyInput = z.object({
  endUse: z.enum(END_USE_VALUES),
  energySourceIndex: z.int().min(1).max(19),
  specificConsumption: amount.max(99_999_999.9999).nullish(),
  pvProductionKwh: optionalAmount,
}).refine((row) => row.endUse === "PV_PRODUCTION"
  ? row.energySourceIndex === 13 && !(row.pvProductionKwh && row.specificConsumption)
  : !row.pvProductionKwh, "Use one photovoltaic quantity and source 13");

export const variantRouter = createTRPCRouter({
  // 1. Get variant with all relations
  getById: protectedProcedure
    .input(z.object({ variantId: id }))
    .query(async ({ ctx, input }) => {
      const variant = await loadVariant(ctx, input);

      return {
        id: variant.id,
        label: variant.label,
        description: variant.description,
        projectId: variant.projectId,
        geometry: serializeGeometry(
          variant.geometry as unknown as Record<string, unknown>,
        ),
        boundaryCondition: serializeBoundaryCondition(
          variant.boundaryCondition as unknown as Record<string, unknown>,
        ),
        energyInputs: variant.energyInputs.map((ei) => ({
          id: ei.id,
          variantId: ei.variantId,
          endUse: ei.endUse,
          energySourceIndex: ei.energySourceIndex,
          specificConsumption: d(ei.specificConsumption),
          pvProductionKwh: d(ei.pvProductionKwh),
        })),
        costItems: variant.costItems.map((ci) => ({
          id: ci.id,
          variantId: ci.variantId,
          category: ci.category,
          subcategory: ci.subcategory,
          description: ci.description,
          materialCostAgg: d(ci.materialCostAgg),
          laborCostAgg: d(ci.laborCostAgg),
          otherCostAgg: d(ci.otherCostAgg),
          details: ci.details.map((det) => ({
            id: det.id,
            costItemId: det.costItemId,
            layerOrder: det.layerOrder,
            description: det.description,
            area: d(det.area),
            materialCost: d(det.materialCost),
            unitPrice: d(det.unitPrice),
            laborCost: d(det.laborCost),
            otherCost: d(det.otherCost),
          })),
        })),
        serviceComponents: variant.serviceComponents.map((sc) => ({
          id: sc.id,
          variantId: sc.variantId,
          name: sc.name,
          constructionCost: d(sc.constructionCost),
          en15459ComponentIndex: sc.en15459ComponentIndex,
          sortOrder: sc.sortOrder,
        })),
        wlcInput: serializeWLCInput(
          variant.wlcInput as unknown as Record<string, unknown>,
        ),
        designCosts: variant.designCosts.map((dc) => ({
          id: dc.id,
          variantId: dc.variantId,
          lineNumber: dc.lineNumber,
          description: dc.description,
          preliminaryCost: d(dc.preliminaryCost),
          definitiveCost: d(dc.definitiveCost),
          executiveCost: d(dc.executiveCost),
          siteManagementCost: d(dc.siteManagementCost),
        })),
        incomeInput: serializeIncomeInput(
          variant.incomeInput as unknown as Record<string, unknown>,
        ),
        maintenanceConfig: serializeMaintenanceConfig(
          variant.maintenanceConfig as unknown as Record<string, unknown>,
        ),
      };
    }),

  // 2. Upsert geometry
  upsertGeometry: protectedProcedure
    .input(
      z.object({
        variantId: id,
        grossFloorArea: optionalAmount,
        netFloorArea: optionalAmount,
        grossVolume: optionalAmount,
        netVolume: optionalAmount,
        unheatedGFA: optionalAmount,
        unheatedNFA: optionalAmount,
        unheatedGrossVol: optionalAmount,
        unheatedNetVol: optionalAmount,
        balconiesArea: optionalAmount,
        otherSurfacesArea: optionalAmount,
        treatedFloorArea: optionalAmount,
        windowArea: optionalAmount,
        totalThermalEnvelope: optionalAmount,
        avgUvalueOpaque: thermalValue,
        avgUvalueGlazing: thermalValue,
        avgHeatRecovery: amount.max(100).nullish(),
        airTightness: thermalValue,
        pvInstalledCapacity: amount.max(9_999_999_999.99).nullish(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await requireEditableVariant(ctx.db, input.variantId, ctx.user.id);

      const { variantId, ...data } = input;
      const result = await ctx.db.geometry.upsert({
        where: { variantId },
        update: data,
        create: { variantId, ...data },
      });

      return serializeGeometry(
        result as unknown as Record<string, unknown>,
      );
    }),

  // 3. Upsert boundary condition
  upsertBoundaryCondition: protectedProcedure
    .input(
      z.object({
        variantId: id,
        referencePeriod: finiteNumber.int().min(1).max(100).optional(),
        interestRate: finiteNumber.min(-0.1).max(0.5).optional(),
        inflationRate: finiteNumber.min(-0.1).max(0.5).optional(),
        energyPrices: z
          .array(
            z.object({
              index: finiteNumber.int().min(2).max(19),
              name: z.string().max(200),
              pricePerKwh: amount,
              annualIncrease: finiteNumber.min(-1).max(1),
            }),
          )
          .max(18)
          .refine((rows) => unique(rows.map((row) => row.index)), "Duplicate tariff")
          .optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await requireEditableVariant(ctx.db, input.variantId, ctx.user.id);

      const { variantId, ...data } = input;
      const result = await ctx.db.boundaryCondition.upsert({
        where: { variantId },
        update: data,
        create: { variantId, ...data },
      });

      return serializeBoundaryCondition(
        result as unknown as Record<string, unknown>,
      );
    }),

  // 4. Upsert energy inputs (batch by variant)
  upsertEnergyInputs: protectedProcedure
    .input(
      z.object({
        variantId: id,
        inputs: z.array(energyInput).min(1).max(END_USE_VALUES.length)
          .refine((rows) => unique(rows.map((row) => row.endUse)), "Duplicate energy use"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await requireEditableVariant(ctx.db, input.variantId, ctx.user.id);

      const results = await ctx.db.$transaction(
        input.inputs.map((ei) =>
          ctx.db.energyInput.upsert({
            where: {
              variantId_endUse: {
                variantId: input.variantId,
                endUse: ei.endUse,
              },
            },
            update: {
              energySourceIndex: ei.energySourceIndex,
              specificConsumption: ei.specificConsumption,
              pvProductionKwh: ei.pvProductionKwh,
            },
            create: {
              variantId: input.variantId,
              endUse: ei.endUse,
              energySourceIndex: ei.energySourceIndex,
              specificConsumption: ei.specificConsumption,
              pvProductionKwh: ei.pvProductionKwh,
            },
          }),
        ),
      );

      return results.map((ei) => ({
        id: ei.id,
        variantId: ei.variantId,
        endUse: ei.endUse,
        energySourceIndex: ei.energySourceIndex,
        specificConsumption: d(ei.specificConsumption),
        pvProductionKwh: d(ei.pvProductionKwh),
      }));
    }),

  // 5. Upsert WLC input
  upsertWLCInput: protectedProcedure
    .input(
      z.object({
        variantId: id,
        landCostMode: z.enum(["UNIT_PRICE", "TOTAL_COST"]).optional(),
        landArea: optionalAmount,
        buildingIndex: thermalValue,
        floorHeight: amount.max(9999.99).nullish(),
        landPrice: optionalAmount,
        landCostTotal: optionalAmount,
        enablingCost1: optionalAmount,
        enablingCost2: optionalAmount,
        planningFees1: optionalAmount,
        planningFees2: optionalAmount,
        userSupportPropMgmt: optionalAmount,
        userSupportCharges: optionalAmount,
        userSupportAdmin: optionalAmount,
        financeCost: optionalAmount,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await requireEditableVariant(ctx.db, input.variantId, ctx.user.id);

      const { variantId, ...data } = input;
      const result = await ctx.db.wLCInput.upsert({
        where: { variantId },
        update: data,
        create: { variantId, ...data },
      });

      return serializeWLCInput(
        result as unknown as Record<string, unknown>,
      );
    }),

  // 6. Upsert design costs (replace pattern)
  upsertDesignCosts: protectedProcedure
    .input(
      z.object({
        variantId: id,
        costs: z.array(
          z.object({
            lineNumber: z.int32().min(0),
            description: z.string().max(500),
            preliminaryCost: amount.optional(),
            definitiveCost: amount.optional(),
            executiveCost: amount.optional(),
            siteManagementCost: amount.optional(),
          }),
        ).max(100).refine((rows) => unique(rows.map((row) => row.lineNumber)), "Duplicate design line"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await requireEditableVariant(ctx.db, input.variantId, ctx.user.id);

      const results = await ctx.db.$transaction(async (tx) => {
        await lockVariant(tx, input.variantId);
        await tx.designCost.deleteMany({
          where: { variantId: input.variantId },
        });

        return tx.designCost.createManyAndReturn({
          data: input.costs.map((c) => ({
            variantId: input.variantId,
            ...c,
          })),
        });
      });

      return results.map((dc) => ({
        id: dc.id,
        variantId: dc.variantId,
        lineNumber: dc.lineNumber,
        description: dc.description,
        preliminaryCost: d(dc.preliminaryCost),
        definitiveCost: d(dc.definitiveCost),
        executiveCost: d(dc.executiveCost),
        siteManagementCost: d(dc.siteManagementCost),
      }));
    }),

  // 7. Upsert income input
  upsertIncomeInput: protectedProcedure
    .input(
      z.object({
        variantId: id,
        rent1MonthlyPerM2: amount.max(99_999_999.99).nullish(),
        rent1Area: optionalAmount,
        rent1Taxes: optionalAmount,
        rent2MonthlyPerM2: amount.max(99_999_999.99).nullish(),
        rent2Area: optionalAmount,
        rent2Taxes: optionalAmount,
        rent3MonthlyPerM2: amount.max(99_999_999.99).nullish(),
        rent3Area: optionalAmount,
        rent3Taxes: optionalAmount,
        otherIncome1: optionalAmount,
        otherIncome1Taxes: optionalAmount,
        otherIncome2: optionalAmount,
        otherIncome2Taxes: optionalAmount,
        otherIncome3: optionalAmount,
        otherIncome3Taxes: optionalAmount,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await requireEditableVariant(ctx.db, input.variantId, ctx.user.id);

      const { variantId, ...data } = input;
      const result = await ctx.db.incomeInput.upsert({
        where: { variantId },
        update: data,
        create: { variantId, ...data },
      });

      return serializeIncomeInput(
        result as unknown as Record<string, unknown>,
      );
    }),

  // 8. Upsert maintenance config
  upsertMaintenanceConfig: protectedProcedure
    .input(
      z.object({
        variantId: id,
        buildingElementMaintenancePercent: finiteNumber.min(0).max(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await requireEditableVariant(ctx.db, input.variantId, ctx.user.id);

      const { variantId, ...data } = input;
      const result = await ctx.db.maintenanceConfig.upsert({
        where: { variantId },
        update: data,
        create: { variantId, ...data },
      });

      return serializeMaintenanceConfig(
        result as unknown as Record<string, unknown>,
      );
    }),

  // 9. Upsert service component (individual CRUD)
  upsertServiceComponent: protectedProcedure
    .input(
      z.object({
        variantId: id,
        componentId: id.optional(),
        name: z.string().max(200),
        constructionCost: amount,
        en15459ComponentIndex: finiteNumber.int().min(1).max(79),
        sortOrder: z.int32().min(0).max(1_000_000).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { variantId, componentId, ...data } = input;
      const result = await ctx.db.$transaction(async (tx) => {
        await requireEditableVariant(tx, variantId, ctx.user.id);
        if (componentId) {
          const [component] = await tx.serviceComponent.updateManyAndReturn({
            where: { id: componentId, variantId },
            data,
          });
          return component ?? notFound();
        }

        await lockVariant(tx, variantId);
        const existing = await tx.serviceComponent.aggregate({
          where: { variantId },
          _count: true,
          _max: { sortOrder: true },
        });
        if (existing._count >= 250) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Too many service components." });
        }
        const sortOrder = data.sortOrder ?? (existing._max.sortOrder ?? -1) + 1;
        return tx.serviceComponent.create({ data: { variantId, ...data, sortOrder } });
      });
      return { ...result, constructionCost: d(result.constructionCost) };
    }),

  deleteServiceComponent: protectedProcedure
    .input(z.object({ componentId: id }))
    .mutation(async ({ ctx, input }) => {
      const { count } = await ctx.db.serviceComponent.deleteMany({
        where: {
          id: input.componentId,
          variant: { project: projectScope(ctx.user.id, "write") },
        },
      });
      if (!count) notFound();
      return { success: true };
    }),
});
