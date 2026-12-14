import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SAMPLE_USER_ID } from "@/server/demo/ensure-public-preview-projects";

export const createTRPCContext = async (opts: { headers: Headers }) => {
  const session = await auth.api.getSession({
    headers: opts.headers,
  });
  return {
    db: prisma,
    session,
    user: session?.user ?? null,
  };
};

const t = initTRPC
  .context<Awaited<ReturnType<typeof createTRPCContext>>>()
  .create({
    transformer: superjson,
    errorFormatter({ shape, error }) {
      if (error.code !== "INTERNAL_SERVER_ERROR") return shape;
      return { ...shape, message: "The request could not be completed. Please retry." };
    },
  });

export const createTRPCRouter = t.router;
export const createCallerFactory = t.createCallerFactory;
export const baseProcedure = t.procedure;
export const middleware = t.middleware;

export const protectedProcedure = t.procedure.use(async (opts) => {
  const { session, user } = opts.ctx;
  if (!user || !session || session.user.id !== user.id || user.id === SAMPLE_USER_ID) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return opts.next({
    ctx: { ...opts.ctx, user, session },
  });
});

// Bound CPU-heavy requests per signed-in principal in each app process.
// Keep only one counter per active user for the current minute.
let windowStart = 0;
const jobs = new Map<string, number>();
export const computeProcedure = protectedProcedure.use(({ ctx, next }) => {
  const now = Date.now();
  if (now - windowStart >= 60_000) {
    jobs.clear();
    windowStart = now;
  }
  const count = jobs.get(ctx.user.id) ?? 0;
  if (count >= 12) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Please wait a minute before running more analyses or exports.",
    });
  }
  jobs.set(ctx.user.id, count + 1);
  return next();
});
