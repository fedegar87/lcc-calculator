import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "../init";
import { accessFields, notFound, projectPermissions, projectScope, requireEditableProject } from "../middleware/auth";
import { id } from "./_input";
import { loadVariant } from "./_load";
import { ensurePublicPreviewProjects } from "@/server/demo/ensure-public-preview-projects";

const BUILDING_USE_VALUES = [
  "RESIDENTIAL_SINGLE",
  "RESIDENTIAL_MULTI",
  "OFFICE",
  "EDUCATION",
  "COMMERCIAL",
  "INDUSTRIAL",
  "OTHER",
] as const;

const VARIANT_LABELS = ["VARIANT_1", "VARIANT_2"] as const;

const projectData = z.object({
  name: z.string().trim().min(1).max(200),
  country: z.string().max(100).optional(),
  region: z.string().max(200).optional(),
  city: z.string().max(200).optional(),
  location: z.string().max(500).optional(),
  author: z.string().max(200).optional(),
  buildingUse: z.enum(BUILDING_USE_VALUES).optional(),
  constructionYear: z.number().int().min(1).max(9999).nullish(),
});

let sampleReady: Promise<void> | undefined;

export const projectRouter = createTRPCRouter({
  list: protectedProcedure.query(async ({ ctx }) => {
    sampleReady ??= ensurePublicPreviewProjects(ctx.db).catch((error) => {
      sampleReady = undefined;
      throw error;
    });
    await sampleReady;
    const projects = await ctx.db.project.findMany({
      where: projectScope(ctx.user.id, "read"),
      select: {
        ...accessFields(ctx.user.id),
        name: true,
        buildingUse: true,
        city: true,
        updatedAt: true,
        _count: { select: { variants: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
    return projects.map(({ userId, members, ...project }) => ({
      ...project,
      ...projectPermissions({ id: project.id, userId, members }, ctx.user.id),
    }));
  }),

  getById: protectedProcedure
    .input(z.object({ projectId: id }))
    .query(async ({ ctx, input }) => {
      const row = await ctx.db.project.findUnique({
        where: { ...projectScope(ctx.user.id, "read"), id: input.projectId },
        include: {
          variants: {
            orderBy: { label: "asc" },
            select: { id: true, label: true, description: true },
          },
          members: accessFields(ctx.user.id).members,
        },
      });
      if (!row) notFound();
      const { userId, members, ...project } = row;
      return {
        ...project,
        ...projectPermissions({ id: row.id, userId, members }, ctx.user.id),
      };
    }),

  create: protectedProcedure
    .input(projectData)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.project.create({
        data: {
          ...input,
          userId: ctx.user.id,
          variants: {
            create: {
              label: "BASE",
              geometry: { create: {} },
              boundaryCondition: { create: {} },
              maintenanceConfig: { create: {} },
            },
          },
        },
        include: {
          variants: { select: { id: true, label: true, description: true } },
        },
      });
    }),

  update: protectedProcedure
    .input(projectData.partial().extend({ projectId: id }))
    .mutation(async ({ ctx, input }) => {
      const { projectId, ...data } = input;
      const [project] = await ctx.db.project.updateManyAndReturn({
        where: { id: projectId, ...projectScope(ctx.user.id, "write") },
        data,
        omit: { userId: true },
      });
      return project ?? notFound();
    }),

  addVariant: protectedProcedure
    .input(
      z.object({
        projectId: id,
        label: z.enum(VARIANT_LABELS),
        description: z.string().max(500).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await requireEditableProject(ctx.db, input.projectId, ctx.user.id);
      // Check if variant with this label already exists
      const existing = await ctx.db.variant.findUnique({
        where: {
          projectId_label: {
            projectId: input.projectId,
            label: input.label,
          },
        },
      });
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `Variant ${input.label} already exists for this project`,
        });
      }

      return ctx.db.variant.create({
        data: {
          projectId: input.projectId,
          label: input.label,
          description: input.description,
          geometry: { create: {} },
          boundaryCondition: { create: {} },
          maintenanceConfig: { create: {} },
        },
        select: { id: true, label: true, description: true },
      });
    }),

  cloneVariant: protectedProcedure
    .input(
      z.object({
        projectId: id,
        label: z.enum(VARIANT_LABELS),
        sourceVariantId: id,
        description: z.string().max(500).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await requireEditableProject(ctx.db, input.projectId, ctx.user.id);
      const existing = await ctx.db.variant.findUnique({
        where: {
          projectId_label: {
            projectId: input.projectId,
            label: input.label,
          },
        },
      });
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `Variant ${input.label} already exists for this project`,
        });
      }

      const sourceVariant = await loadVariant(ctx, {
        projectId: input.projectId,
        variantId: input.sourceVariantId,
      });

      return ctx.db.variant.create({
        data: {
          projectId: input.projectId,
          label: input.label,
          description: input.description,
          geometry: {
            create: sourceVariant.geometry
              ? {
                  grossFloorArea: sourceVariant.geometry.grossFloorArea,
                  netFloorArea: sourceVariant.geometry.netFloorArea,
                  grossVolume: sourceVariant.geometry.grossVolume,
                  netVolume: sourceVariant.geometry.netVolume,
                  unheatedGFA: sourceVariant.geometry.unheatedGFA,
                  unheatedNFA: sourceVariant.geometry.unheatedNFA,
                  unheatedGrossVol: sourceVariant.geometry.unheatedGrossVol,
                  unheatedNetVol: sourceVariant.geometry.unheatedNetVol,
                  balconiesArea: sourceVariant.geometry.balconiesArea,
                  otherSurfacesArea: sourceVariant.geometry.otherSurfacesArea,
                  treatedFloorArea: sourceVariant.geometry.treatedFloorArea,
                  windowArea: sourceVariant.geometry.windowArea,
                  totalThermalEnvelope: sourceVariant.geometry.totalThermalEnvelope,
                  avgUvalueOpaque: sourceVariant.geometry.avgUvalueOpaque,
                  avgUvalueGlazing: sourceVariant.geometry.avgUvalueGlazing,
                  avgHeatRecovery: sourceVariant.geometry.avgHeatRecovery,
                  airTightness: sourceVariant.geometry.airTightness,
                  pvInstalledCapacity: sourceVariant.geometry.pvInstalledCapacity,
                  manualDesignConstructionCost:
                    sourceVariant.geometry.manualDesignConstructionCost,
                }
              : {},
          },
          boundaryCondition: {
            create:
              sourceVariant.boundaryCondition
                ? {
                    stakeholderRole: sourceVariant.boundaryCondition.stakeholderRole,
                    referencePeriod: sourceVariant.boundaryCondition.referencePeriod,
                    interestRate: sourceVariant.boundaryCondition.interestRate,
                    inflationRate: sourceVariant.boundaryCondition.inflationRate,
                    energyPrices: Array.isArray(
                      sourceVariant.boundaryCondition.energyPrices,
                    )
                      ? sourceVariant.boundaryCondition.energyPrices
                      : [],
                  }
                : {},
          },
          maintenanceConfig: {
            create:
              sourceVariant.maintenanceConfig
                ? {
                    buildingElementMaintenancePercent:
                      sourceVariant.maintenanceConfig
                        .buildingElementMaintenancePercent,
                  }
                : {},
          },
          energyInputs:
            sourceVariant.energyInputs.length > 0
              ? {
                  create: sourceVariant.energyInputs.map((entry) => ({
                    endUse: entry.endUse,
                    energySourceIndex: entry.energySourceIndex,
                    specificConsumption: entry.specificConsumption,
                    pvProductionKwh: entry.pvProductionKwh,
                  })),
                }
              : undefined,
          costItems:
            sourceVariant.costItems.length > 0
              ? {
                  create: sourceVariant.costItems.map((item) => ({
                    category: item.category,
                    subcategory: item.subcategory,
                    description: item.description,
                    materialCostAgg: item.materialCostAgg,
                    laborCostAgg: item.laborCostAgg,
                    otherCostAgg: item.otherCostAgg,
                    details:
                      item.details.length > 0
                        ? {
                            create: item.details.map((detail) => ({
                              layerOrder: detail.layerOrder,
                              description: detail.description,
                              area: detail.area,
                              materialCost: detail.materialCost,
                              unitPrice: detail.unitPrice,
                              laborCost: detail.laborCost,
                              otherCost: detail.otherCost,
                            })),
                          }
                        : undefined,
                  })),
                }
              : undefined,
          serviceComponents:
            sourceVariant.serviceComponents.length > 0
              ? {
                  create: sourceVariant.serviceComponents.map((component) => ({
                    name: component.name,
                    constructionCost: component.constructionCost,
                    en15459ComponentIndex: component.en15459ComponentIndex,
                    sortOrder: component.sortOrder,
                  })),
                }
              : undefined,
          wlcInput: sourceVariant.wlcInput
            ? {
                create: {
                  landArea: sourceVariant.wlcInput.landArea,
                  buildingIndex: sourceVariant.wlcInput.buildingIndex,
                  floorHeight: sourceVariant.wlcInput.floorHeight,
                  landPrice: sourceVariant.wlcInput.landPrice,
                  landCostMode: sourceVariant.wlcInput.landCostMode,
                  landCostTotal: sourceVariant.wlcInput.landCostTotal,
                  enablingCost1: sourceVariant.wlcInput.enablingCost1,
                  enablingCost2: sourceVariant.wlcInput.enablingCost2,
                  planningFees1: sourceVariant.wlcInput.planningFees1,
                  planningFees2: sourceVariant.wlcInput.planningFees2,
                  userSupportPropMgmt:
                    sourceVariant.wlcInput.userSupportPropMgmt,
                  userSupportCharges: sourceVariant.wlcInput.userSupportCharges,
                  userSupportAdmin: sourceVariant.wlcInput.userSupportAdmin,
                  financeCost: sourceVariant.wlcInput.financeCost,
                },
              }
            : undefined,
          designCosts:
            sourceVariant.designCosts.length > 0
              ? {
                  create: sourceVariant.designCosts.map((cost) => ({
                    lineNumber: cost.lineNumber,
                    description: cost.description,
                    preliminaryCost: cost.preliminaryCost,
                    definitiveCost: cost.definitiveCost,
                    executiveCost: cost.executiveCost,
                    siteManagementCost: cost.siteManagementCost,
                  })),
                }
              : undefined,
          incomeInput: sourceVariant.incomeInput
            ? {
                create: {
                  rent1MonthlyPerM2: sourceVariant.incomeInput.rent1MonthlyPerM2,
                  rent1Area: sourceVariant.incomeInput.rent1Area,
                  rent1Taxes: sourceVariant.incomeInput.rent1Taxes,
                  rent2MonthlyPerM2: sourceVariant.incomeInput.rent2MonthlyPerM2,
                  rent2Area: sourceVariant.incomeInput.rent2Area,
                  rent2Taxes: sourceVariant.incomeInput.rent2Taxes,
                  rent3MonthlyPerM2: sourceVariant.incomeInput.rent3MonthlyPerM2,
                  rent3Area: sourceVariant.incomeInput.rent3Area,
                  rent3Taxes: sourceVariant.incomeInput.rent3Taxes,
                  otherIncome1: sourceVariant.incomeInput.otherIncome1,
                  otherIncome1Taxes: sourceVariant.incomeInput.otherIncome1Taxes,
                  otherIncome2: sourceVariant.incomeInput.otherIncome2,
                  otherIncome2Taxes: sourceVariant.incomeInput.otherIncome2Taxes,
                  otherIncome3: sourceVariant.incomeInput.otherIncome3,
                  otherIncome3Taxes: sourceVariant.incomeInput.otherIncome3Taxes,
                  expectedPricePerM2: sourceVariant.incomeInput.expectedPricePerM2,
                },
              }
            : undefined,
        },
        select: { id: true, label: true, description: true },
      });
    }),
});
