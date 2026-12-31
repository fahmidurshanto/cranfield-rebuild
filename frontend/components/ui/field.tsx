import { cn } from "@/lib/cn";
import { IconChevronDown } from "./icons";

const controlClasses =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm " +
  "placeholder:text-slate-400 transition-all duration-200 outline-none " +
  "hover:border-logo-blue-400 focus:border-logo-blue-500 focus:ring-4 focus:ring-logo-blue-100 " +
  "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 disabled:shadow-none";

export function Field({
  label,
  htmlFor,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-semibold text-navy-900">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Input({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlClasses, "min-h-11", className)} {...rest} />;
}

export function Textarea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(controlClasses, "min-h-24 resize-y", className)} {...rest} />;
}

export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        className={cn(controlClasses, "min-h-11 cursor-pointer appearance-none pr-10", className)}
        {...rest}
      >
        {children}
      </select>
      <IconChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-logo-blue-600" />
    </div>
  );
}

export function Checkbox({
  label,
  className,
  ...rest
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700 select-none",
        className,
      )}
    >
      <input
        type="checkbox"
        className="h-4.5 w-4.5 shrink-0 cursor-pointer rounded accent-logo-blue-600"
        {...rest}
      />
      {label}
    </label>
  );
}
