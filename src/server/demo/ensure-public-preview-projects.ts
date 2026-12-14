import type { PrismaClient } from "../../generated/prisma/client";
import { PROJECT_META, BOUNDARY_CONDITIONS } from "../../../prisma/seed-data/shared";
import { baseVariantData } from "../../../prisma/seed-data/base-variant";
import { variant1Data } from "../../../prisma/seed-data/variant-1";
import { variant2Data } from "../../../prisma/seed-data/variant-2";

// Versioned IDs keep old user-edited previews untouched and private.
// Only the exact project/owner pair is public. Names and emails never grant access.
export const SAMPLE_PROJECT_ID = "lcczero-reference-v110";
export const SAMPLE_USER_ID = "lcczero-samples-v110";
export const SAMPLE_USER_EMAIL = "examples-v110@lcczero.invalid";

export async function ensurePublicPreviewProjects(db: PrismaClient) {
  const where = { id: SAMPLE_PROJECT_ID, userId: SAMPLE_USER_ID };
  if (await db.project.findUnique({ where, select: { id: true } })) return;

  // Concurrent cold starts can race to insert the same nested record.
  // The losing transaction only succeeds if the intended sample now exists.
  try {
    await db.project.create({
      data: {
        id: SAMPLE_PROJECT_ID,
        ...PROJECT_META,
        user: {
          connectOrCreate: {
            where: { id: SAMPLE_USER_ID },
            create: {
              id: SAMPLE_USER_ID,
              name: "LCCzero examples",
              email: SAMPLE_USER_EMAIL,
            },
          },
        },
        variants: {
          create: [baseVariantData, variant1Data, variant2Data].map((data) => ({
            label: data.label,
            description: data.description,
            geometry: { create: data.geometry },
            boundaryCondition: { create: BOUNDARY_CONDITIONS },
            energyInputs: { create: data.energyInputs },
            costItems: { create: data.costItems },
            serviceComponents: {
              create: data.serviceComponents.map((component, sortOrder) => ({
                ...component,
                sortOrder,
              })),
            },
            wlcInput: { create: data.wlcInput },
            designCosts: { create: data.designCosts },
            incomeInput: { create: data.incomeInput },
            maintenanceConfig: { create: data.maintenanceConfig },
          })),
        },
      },
    });
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === "P2002")) {
      throw error;
    }
    const sample = await db.project.findUnique({
      where,
      select: { id: true },
    });
    if (!sample) throw error;
  }
}
