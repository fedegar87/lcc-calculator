"use client";

import { useEffect, useId, useRef } from "react";
import { useWatch, type Control, type FieldValues } from "react-hook-form";
import { useSaveStatus } from "./use-save-status";

interface UseAutosaveOptions<T extends FieldValues> {
  control: Control<T>;
  onSave: (values: T) => Promise<void>;
  debounceMs?: number;
}

export function useAutosave<T extends FieldValues>({
  control,
  onSave,
  debounceMs = 500,
}: UseAutosaveOptions<T>) {
  const values = useWatch({ control });
  const key = useId();
  const previous = useRef<string | undefined>(undefined);
  const { queue } = useSaveStatus();

  useEffect(() => {
    const serialized = JSON.stringify(values);
    if (previous.current !== undefined && serialized !== previous.current) {
      queue.schedule(key, () => onSave(values as T), debounceMs);
    }
    previous.current = serialized;
  }, [values, onSave, debounceMs, key, queue]);
}
