import { createTRPCRouter, protectedProcedure } from "../init";
import { calculationInput } from "./_input";
import { calculateVariant } from "./_load";

export const calculationRouter = createTRPCRouter({
  calculate: protectedProcedure
    .input(calculationInput)
    .query(async ({ ctx, input }) => (await calculateVariant(ctx, input)).result),
});
