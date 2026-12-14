import { TRPCError } from "@trpc/server";
import type { Prisma } from "@/generated/prisma/client";
import { calculateLCC } from "@/engine";
import { validateVariantInput } from "@/engine/validation";
import { accessFields, notFound, projectPermissions, projectScope } from "../middleware/auth";
import { buildVariantInput } from "./_shared";

type Context = { db: Prisma.TransactionClient; user: { id: string } };
type Selection = { variantId: string; projectId?: string };

export async function loadVariant({ db, user }: Context, selection: Selection) {
  const variant = await db.variant.findUnique({
    where: {
      id: selection.variantId,
      projectId: selection.projectId,
      project: projectScope(user.id, "read"),
    },
    include: {
      project: { select: { ...accessFields(user.id), name: true, city: true } },
      geometry: true,
      boundaryCondition: true,
      energyInputs: { orderBy: { endUse: "asc" } },
      costItems: {
        orderBy: [{ category: "asc" }, { id: "asc" }],
        include: { details: { orderBy: [{ layerOrder: "asc" }, { id: "asc" }] } },
      },
      serviceComponents: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
      wlcInput: true,
      designCosts: { orderBy: [{ lineNumber: "asc" }, { id: "asc" }] },
      incomeInput: true,
      maintenanceConfig: true,
    },
  });
  return variant ?? notFound();
}

export async function loadCalculation(ctx: Context, selection: Selection) {
  const variant = await loadVariant(ctx, selection);
  if (!variant.boundaryCondition) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Complete the boundary conditions first." });
  }
  const input = buildVariantInput(variant);
  const errors = validateVariantInput(input);
  if (errors.length) {
    throw new TRPCError({ code: "BAD_REQUEST", message: errors.join("; ") });
  }
  return { variant, input, ...projectPermissions(variant.project, ctx.user.id) };
}

export async function calculateVariant(ctx: Context, selection: Selection) {
  const data = await loadCalculation(ctx, selection);
  try {
    return { ...data, result: calculateLCC(data.input) };
  } catch {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Please check your calculation inputs." });
  }
}
