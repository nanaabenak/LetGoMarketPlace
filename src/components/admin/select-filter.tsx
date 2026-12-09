"use client";

import { selectClassName } from "@/components/ui/form";
import { cn } from "@/lib/utils";

export function SelectFilter({
  name,
  label,
  defaultValue,
  options,
  className,
  id,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  options: { value: string; label: string }[];
  className?: string;
  id?: string;
}) {
  return (
    <>
      <label htmlFor={id ?? name} className="sr-only">
        {label}
      </label>
      <select
        id={id ?? name}
        name={name}
        defaultValue={defaultValue}
        className={cn(selectClassName, "h-10 w-auto", className)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </>
  );
}
