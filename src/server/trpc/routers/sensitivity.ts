import { z } from "zod";
import { TRPCError } from "@trpc/server";
import type { Prisma } from "@/generated/prisma/client";
import { computeProcedure, createTRPCRouter, protectedProcedure } from "../init";
import { notFound, projectScope } from "../middleware/auth";
import { runDSA, runEE } from "@/engine/sensitivity";
import { DEFAULT_PARAMETER_REGISTRY, listApplicableParameters } from "@/engine/sensitivity/parameters";
import type { OutputId, ParameterSpec } from "@/engine/sensitivity/types";
import { calculationInput, id, unique } from "./_input";
import { loadCalculation } from "./_load";

const OUTPUT_IDS = [
  "lcc", "lccNetResidual", "wlc", "kpiLCCPerM2", "kpiWLCPerM2",
] as const satisfies readonly OutputId[];

const parameterIds = DEFAULT_PARAMETER_REGISTRY.map((p) => p.id);
const parameters = (min: number) => z.array(z.enum(parameterIds))
  .min(min).max(parameterIds.length).refine(unique, "Choose distinct parameters");
const runInput = calculationInput.extend({
  outputs: z.array(z.enum(OUTPUT_IDS)).min(1).max(OUTPUT_IDS.length).refine(unique, "Choose distinct outputs"),
});

function resolveSpec(spec: ParameterSpec, input: Parameters<ParameterSpec["baseline"]>[0]) {
  return {
    id: spec.id,
    label: spec.label,
    group: spec.group,
    baseline: spec.baseline(input),
    defaultBounds: spec.defaultBounds,
  };
}

function evaluate<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: error instanceof Error ? error.message : "The sensitivity calculation failed.",
    });
  }
}

function json(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value));
}

type Calculation = Awaited<ReturnType<typeof loadCalculation>>;

async function saveRun(
  db: Prisma.TransactionClient,
  userId: string,
  data: Calculation,
  config: { parameters: string[]; seed?: number },
  run: ReturnType<typeof runDSA> | ReturnType<typeof runEE>,
) {
  // Do not write to samples or projects shared with a viewer.
  if (!data.canEdit) return { id: null, createdAt: null };
  const ee = "distribution" in run;
  const specs = DEFAULT_PARAMETER_REGISTRY
    .filter((spec) => config.parameters.includes(spec.id))
    .map((spec) => resolveSpec(spec, data.input));
  return db.sensitivityRun.create({
    data: {
      variantId: data.variant.id,
      method: ee ? "EE" : "DSA",
      config: json({ ...config, input: data.input }),
      parameterSpecs: json(specs),
      baselineSnapshot: json(run.baseline),
      result: json(ee ? { entries: run.entries, distribution: run.distribution } : run.entries),
      diagnostics: json(run.diagnostics),
      engineVersion: run.baseline.engineVersion,
      formulaMode: "EXCEL_BUGFIXED",
      methodProfile: run.baseline.methodProfile,
      seed: config.seed,
      createdById: userId,
    },
    select: { id: true, createdAt: true },
  });
}

// Histories are personal even where a project is shared.
function historyScope(userId: string): Prisma.SensitivityRunWhereInput {
  return {
    createdById: userId,
    formulaMode: "EXCEL_BUGFIXED",
    variant: { project: projectScope(userId, "read") },
  };
}

export const sensitivityRouter = createTRPCRouter({
  listParameters: protectedProcedure
    .input(calculationInput)
    .query(async ({ ctx, input }) => {
      const data = await loadCalculation(ctx, input);
      return listApplicableParameters(data.input).map((spec) => resolveSpec(spec, data.input));
    }),

  runDSA: computeProcedure
    .input(runInput.extend({
      parameters: parameters(1),
      delta: z.number().positive().max(0.5).default(0.1),
    }))
    .mutation(async ({ ctx, input }) => {
      const data = await loadCalculation(ctx, input);
      const { parameters, outputs, delta } = input;
      const config = { parameters, outputs, delta };
      const run = evaluate(() => runDSA(data.input, config));
      const saved = await saveRun(ctx.db, ctx.user.id, data, config, run);
      return { ...run, ...saved, method: "DSA" as const };
    }),

  runEE: computeProcedure
    .input(runInput.extend({
      parameters: parameters(2),
      r: z.number().int().min(4).max(20).default(10),
      rCandidates: z.number().int().min(100).max(10_000).default(10_000),
      rSamples: z.number().int().min(10).max(100).default(100),
      p: z.number().int().min(2).max(16).multipleOf(2).default(4),
      seed: z.int32().default(42),
      variationScheme: z.enum(["fixedPct", "literature"]).default("literature"),
    }))
    .mutation(async ({ ctx, input }) => {
      const data = await loadCalculation(ctx, input);
      const { parameters, outputs, r, rCandidates, rSamples, p, seed, variationScheme } = input;
      const config = { parameters, outputs, r, rCandidates, rSamples, p, seed, variationScheme };
      const run = evaluate(() => runEE(data.input, config));
      const saved = await saveRun(ctx.db, ctx.user.id, data, config, run);
      return { ...run, ...saved, method: "EE" as const };
    }),

  listRuns: protectedProcedure
    .input(z.object({ variantId: id }))
    .query(({ ctx, input }) => ctx.db.sensitivityRun.findMany({
      where: { ...historyScope(ctx.user.id), variantId: input.variantId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        method: true,
        formulaMode: true,
        methodProfile: true,
        engineVersion: true,
        createdAt: true,
        diagnostics: true,
      },
    })),

  getRun: protectedProcedure
    .input(z.object({ runId: id }))
    .query(async ({ ctx, input }) => {
      const run = await ctx.db.sensitivityRun.findUnique({
        where: { ...historyScope(ctx.user.id), id: input.runId },
      });
      return run ?? notFound();
    }),
});
