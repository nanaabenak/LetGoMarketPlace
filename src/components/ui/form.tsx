import { cn } from "@/lib/utils";

export const inputClassName =
  "block w-full rounded-xl border border-line bg-white px-3.5 text-sm text-ink placeholder:text-muted/60 transition focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:cursor-not-allowed disabled:bg-paper aria-[invalid=true]:border-red-400 aria-[invalid=true]:ring-red-500/10";

export const selectClassName = cn(inputClassName, "h-11 pr-8");

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="flex items-baseline justify-between gap-2 text-[13px] font-semibold text-ink"
      >
        <span>
          {label}
          {required ? (
            <span className="ml-0.5 text-red-600" aria-hidden="true">
              *
            </span>
          ) : null}
        </span>
        {!required ? (
          <span className="text-[11px] font-normal text-muted">Optional</span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-xs font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-xs leading-relaxed text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Checkbox({
  id,
  name,
  defaultChecked,
  label,
  description,
  value = "on",
  required,
}: {
  id: string;
  name: string;
  defaultChecked?: boolean;
  label: React.ReactNode;
  description?: string;
  value?: string;
  required?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        name={name}
        type="checkbox"
        value={value}
        defaultChecked={defaultChecked}
        required={required}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-line text-brand-600 accent-[var(--brand-600)] focus:ring-brand-500"
      />
      <div className="space-y-0.5">
        <label htmlFor={id} className="block text-sm font-medium text-ink">
          {label}
        </label>
        {description ? (
          <p className="text-xs leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
    </div>
  );
}
