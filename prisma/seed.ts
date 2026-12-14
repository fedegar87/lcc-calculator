import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { ensurePublicPreviewProjects } from "../src/server/demo/ensure-public-preview-projects";

async function seed() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await ensurePublicPreviewProjects(prisma);
    console.log("The synthetic example is available.");
  } finally {
    await prisma.$disconnect();
  }
}

seed().catch((error: unknown) => {
  console.error("Could not prepare the synthetic example.", error);
  process.exitCode = 1;
});
