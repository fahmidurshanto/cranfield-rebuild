import Link from "next/link";
import { cn } from "@/lib/cn";
import { Spinner } from "./feedback";

export type ButtonVariant = "primary" | "gold" | "secondary" | "ghost" | "danger" | "dangerGhost";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-navy-800 text-white shadow-sm hover:bg-navy-700 active:bg-navy-900 disabled:bg-navy-300",
  gold:
    "bg-gold-500 text-navy-950 shadow-[0_8px_20px_-8px_rgb(199_156_61/0.8)] hover:bg-gold-400 active:bg-gold-600 disabled:bg-gold-200",
  secondary:
    "border border-slate-300 bg-white text-navy-900 shadow-sm hover:border-gold-400 hover:text-navy-950 active:bg-gold-100/50",
  ghost: "text-slate-600 hover:bg-gold-100/60 hover:text-navy-900 active:bg-gold-100",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-500 active:bg-red-700 disabled:bg-red-300",
  dangerGhost:
    "border border-red-200 bg-white text-red-700 hover:border-red-300 hover:bg-red-50 active:bg-red-100",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-9 gap-1.5 rounded-lg px-3 text-[13px]",
  md: "min-h-10 gap-2 rounded-xl px-4 text-sm",
  lg: "min-h-11 gap-2 rounded-xl px-5 text-sm",
};

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(
    "inline-flex cursor-pointer items-center justify-center font-semibold whitespace-nowrap",
    "transition-all duration-200 ease-out hover:-translate-y-px active:translate-y-0",
    "disabled:pointer-events-none disabled:opacity-60 disabled:hover:translate-y-0",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses(variant, size, className)}
      {...rest}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

export interface ButtonLinkProps {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
}

export function ButtonLink({ href, variant, size, className, children }: ButtonLinkProps) {
  return (
    <Link href={href} className={buttonClasses(variant, size, className)}>
      {children}
    </Link>
  );
}

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: "default" | "danger";
}

export function IconButton({ label, tone = "default", className, children, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border bg-white shadow-sm transition-all duration-200",
        "hover:-translate-y-px active:translate-y-0 disabled:pointer-events-none disabled:opacity-50",
        tone === "danger"
          ? "border-red-200 text-red-600 hover:border-red-300 hover:bg-red-50"
          : "border-slate-200 text-slate-600 hover:border-gold-400 hover:text-navy-900",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
