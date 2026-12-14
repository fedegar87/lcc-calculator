import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  ensurePublicPreviewProjects,
  SAMPLE_PROJECT_ID,
  SAMPLE_USER_EMAIL,
  SAMPLE_USER_ID,
} from "@/server/demo/ensure-public-preview-projects";

describe("Synthetic example provisioning", () => {
  it("creates one example without credentials and leaves it untouched on repeated runs", async () => {
    const project = {
      findUnique: vi.fn().mockResolvedValueOnce(null).mockResolvedValue({ id: SAMPLE_PROJECT_ID }),
      create: vi.fn(),
    };
    const db = { project } as unknown as PrismaClient;
    await ensurePublicPreviewProjects(db);
    await ensurePublicPreviewProjects(db);
    expect(project.create).toHaveBeenCalledTimes(1);
    expect(project.findUnique).toHaveBeenLastCalledWith({
      where: { id: SAMPLE_PROJECT_ID, userId: SAMPLE_USER_ID },
      select: { id: true },
    });
    const { data } = project.create.mock.calls[0][0];
    expect(data.id).toBe(SAMPLE_PROJECT_ID);
    expect(data.user.connectOrCreate).toEqual({
      where: { id: SAMPLE_USER_ID },
      create: { id: SAMPLE_USER_ID, name: "LCCzero examples", email: SAMPLE_USER_EMAIL },
    });
    expect(data.variants.create.map((v: { label: string }) => v.label)).toEqual([
      "BASE", "VARIANT_1", "VARIANT_2",
    ]);
  });

  it("accepts a concurrent insert only when the intended project exists", async () => {
    const conflict = Object.assign(new Error("Unique constraint"), { code: "P2002" });
    const project = {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockRejectedValue(conflict),
    };
    const db = { project } as unknown as PrismaClient;
    await expect(ensurePublicPreviewProjects(db)).rejects.toBe(conflict);
    project.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: SAMPLE_PROJECT_ID });
    await expect(ensurePublicPreviewProjects(db)).resolves.toBeUndefined();
  });
});
