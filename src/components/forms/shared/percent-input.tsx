"use client";

import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { NumericFormat } from "react-number-format";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { percentageInput } from "./financial-drafts";

interface PercentInputProps<T extends FieldValues> {
  name: Path<T>;
  control: Control<T>;
  label: string;
  placeholder?: string;
  hint?: string;
  decimalScale?: number;
  allowNegative?: boolean;
}

export function PercentInput<T extends FieldValues>({
  name,
  control,
  label,
  placeholder,
  hint,
  decimalScale = 6,
  allowNegative = true,
}: PercentInputProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field: { onChange, value, ref, ...field }, fieldState }) => (
        <div className="space-y-1">
          <Label htmlFor={name}>{label}</Label>
          <NumericFormat
            {...field}
            getInputRef={ref}
            id={name}
            value={typeof value === "number" ? value * 100 : ""}
            onValueChange={({ floatValue }, { source }) => {
              if (source === "event") onChange(percentageInput(floatValue));
            }}
            decimalScale={decimalScale}
            allowNegative={allowNegative}
            suffix=" %"
            placeholder={placeholder}
            customInput={Input}
            className={cn(fieldState.invalid && "border-destructive")}
            aria-describedby={
              hint || fieldState.error ? `${name}-help` : undefined
            }
            aria-invalid={fieldState.invalid}
          />
          {hint && !fieldState.error && (
            <p
              id={`${name}-help`}
              className="text-xs text-muted-foreground"
            >
              {hint}
            </p>
          )}
          {fieldState.error && (
            <p id={`${name}-help`} className="text-sm text-destructive">{fieldState.error.message}</p>
          )}
        </div>
      )}
    />
  );
}
