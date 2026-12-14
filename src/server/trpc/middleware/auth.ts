import { TRPCError } from "@trpc/server";
import type { Prisma } from "@/generated/prisma/client";
import { SAMPLE_PROJECT_ID, SAMPLE_USER_ID } from "@/server/demo/ensure-public-preview-projects";

type Access = "read" | "write";

const sample = { id: SAMPLE_PROJECT_ID, userId: SAMPLE_USER_ID };

/** Apply the same predicate to projects and through variant, cost and run relations. */
export function projectScope(userId: string, access: Access): Prisma.ProjectWhereInput {
  const members: Prisma.ProjectMemberWhereInput = { userId };
  if (access === "write") members.role = { in: ["OWNER", "EDITOR"] };
  const authorized = { OR: [{ userId }, { members: { some: members } }] };
  return access === "write"
    ? { ...authorized, NOT: sample }
    : { OR: [sample, ...authorized.OR] };
}

/** Select only the current user's role. Never send membership records to the browser. */
export function accessFields(userId: string) {
  return {
    id: true,
    userId: true,
    members: { where: { userId }, select: { role: true } },
  } as const;
}

export function projectPermissions(
  project: { id: string; userId: string; members: { role: string }[] },
  userId: string,
) {
  const isSample = project.id === SAMPLE_PROJECT_ID && project.userId === SAMPLE_USER_ID;
  const canEdit = !isSample && (
    project.userId === userId ||
    project.members.some(({ role }) => role === "EDITOR" || role === "OWNER")
  );
  return { isSample, canEdit };
}

export function notFound(): never {
  throw new TRPCError({ code: "NOT_FOUND" });
}

export async function requireEditableProject(
  db: Prisma.TransactionClient,
  projectId: string,
  userId: string,
) {
  const project = await db.project.findUnique({
    where: { ...projectScope(userId, "write"), id: projectId },
    select: { id: true },
  });
  if (!project) notFound();
}

export async function requireEditableVariant(
  db: Prisma.TransactionClient,
  variantId: string,
  userId: string,
) {
  const variant = await db.variant.findUnique({
    where: { id: variantId, project: projectScope(userId, "write") },
    select: { id: true },
  });
  if (!variant) notFound();
}

/** Serialize changes even for a category that has not been inserted yet. */
export async function lockVariant(tx: Prisma.TransactionClient, variantId: string) {
  await tx.$queryRaw`SELECT id FROM "Variant" WHERE id = ${variantId} FOR UPDATE`;
}
