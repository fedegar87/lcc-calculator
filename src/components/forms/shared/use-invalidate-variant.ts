"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/server/trpc/client";

export function useInvalidateVariant(variantId: string) {
  const trpc = useTRPC();
  const client = useQueryClient();
  return async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: trpc.variant.getById.queryKey({ variantId }) }),
      client.invalidateQueries({ queryKey: trpc.calculation.calculate.queryKey({ variantId }) }),
      client.invalidateQueries({ queryKey: trpc.sensitivity.listParameters.queryKey({ variantId }) }),
    ]);
  };
}
