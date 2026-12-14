"use client";

import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from "react-hook-form";
import { NumericFormat } from "react-number-format";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface NumberInputProps<T extends FieldValues> {
  name: Path<T>;
  control: Control<T>;
  label: string;
  placeholder?: string;
  suffix?: string;
  decimalScale?: number;
  fixedDecimalScale?: boolean;
  hint?: string;
  ariaLabel?: string;
}

export function NumberInput<T extends FieldValues>({
  name,
  control,
  label,
  placeholder,
  suffix,
  decimalScale = 2,
  fixedDecimalScale = false,
  hint,
  ariaLabel,
}: NumberInputProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field: { onChange, value, ref, ...field }, fieldState }) => {
        const isEmpty = value === null || value === undefined;
        return (
        <div className="space-y-1">
          <Label htmlFor={name}>{label}</Label>
          <NumericFormat
            {...field}
            getInputRef={ref}
            id={name}
            value={isEmpty ? "" : (value as number)}
            onValueChange={(vals, { source }) => {
              if (source === "event") onChange(vals.floatValue ?? null);
            }}
            allowNegative={false}
            thousandSeparator=","
            decimalScale={decimalScale}
            fixedDecimalScale={fixedDecimalScale}
            suffix={isEmpty ? undefined : suffix}
            placeholder={placeholder ?? (suffix ? `—${suffix}` : "—")}
            customInput={Input}
            className={cn(
              fieldState.invalid && "border-destructive",
              isEmpty && "bg-muted/30",
            )}
            aria-label={ariaLabel}
            aria-describedby={hint ? `${name}-hint` : undefined}
          />
          {hint && !fieldState.error ? (
            <p id={`${name}-hint`} className="text-xs text-muted-foreground">
              {hint}
            </p>
          ) : null}
          {fieldState.error && (
            <p className="text-sm text-destructive">
              {fieldState.error.message}
            </p>
          )}
        </div>
        );
      }}
    />
  );
}
