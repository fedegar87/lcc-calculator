import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL!;
  // The driver adapter creates a pg pool. Honour Prisma's optional pool limit
  // for small deployments and single-connection test databases.
  const limit = Number(new URL(connectionString).searchParams.get("connection_limit"));
  const adapter = new PrismaPg({
    connectionString,
    ...(Number.isSafeInteger(limit) && limit > 0 ? { max: limit } : {}),
  });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

globalForPrisma.prisma = prisma;
