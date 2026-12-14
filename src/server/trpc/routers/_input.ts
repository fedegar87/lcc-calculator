import { z } from "zod";

export const id = z.string().min(1).max(128);
export const amount = z.number().finite().min(0).max(999_999_999_999.99);
export const optionalAmount = amount.nullish();
export const formulaModeSchema = z.literal("excel_bugfixed").default("excel_bugfixed");
export const calculationInput = z.object({
  variantId: id,
  projectId: id.optional(),
  formulaMode: formulaModeSchema,
});

export function unique(values: readonly unknown[]) {
  return new Set(values).size === values.length;
}
