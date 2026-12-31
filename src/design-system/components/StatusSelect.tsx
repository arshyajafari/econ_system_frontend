import type { SelectHTMLAttributes } from "react";
import type { StatusBadgeVariant } from "./StatusBadge";

export type StatusSelectOption<T extends string> = {
  value: T;
  label: string;
};

export interface StatusSelectProps<T extends string>
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange"> {
  value: T;
  options: readonly StatusSelectOption<T>[];
  variantFor: (value: T) => StatusBadgeVariant;
  onChange: (value: T) => void;
}

export function StatusSelect<T extends string>({
  value,
  options,
  variantFor,
  onChange,
  className = "",
  ...selectProps
}: StatusSelectProps<T>) {
  return (
    <select
      {...selectProps}
      value={value}
      data-variant={variantFor(value)}
      className={["ui-status-select", className].filter(Boolean).join(" ")}
      onChange={(event) => onChange(event.target.value as T)}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
