"use client";

import { useId, useState } from "react";
import { createRowEditor } from "./save-queue";
import { useSaveStatus } from "./use-save-status";

/** Keep every edited field visible until the matching write and refetch finish. */
export function useRowDrafts<T extends object>() {
  const { queue } = useSaveStatus();
  const scope = useId();
  const [drafts, setDrafts] = useState<Record<string, Partial<T>>>({});
  const [update] = useState(() => createRowEditor<T>(queue, scope, setDrafts));
  return [drafts, update] as const;
}
