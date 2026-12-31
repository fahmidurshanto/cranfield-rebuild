import Link from "next/link";
import { cn } from "@/lib/cn";
import { Spinner } from "./feedback";

export type ButtonVariant = "primary" | "gold" | "secondary" | "ghost" | "danger" | "dangerGhost";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-logo-blue-700 to-logo-blue-600 text-white shadow-[0_8px_20px_-8px_rgb(13_79_156/0.8)] ring-1 ring-logo-blue-800/40 ring-inset hover:from-logo-blue-600 hover:to-logo-blue-500 active:from-logo-blue-800 active:to-logo-blue-700 disabled:from-logo-blue-300 disabled:to-logo-blue-300",
  // Portal CTA: logo-blue body with a thin gold edge (logo colours), not plain gold.
  gold:
    "bg-gradient-to-r from-logo-blue-700 via-logo-blue-500 to-logo-blue-700 text-white shadow-[0_10px_24px_-10px_rgb(13_79_156/0.9)] ring-1 ring-gold-400/80 ring-inset hover:from-logo-blue-600 hover:via-logo-blue-400 hover:to-logo-blue-600 active:from-logo-blue-800 active:via-logo-blue-600 active:to-logo-blue-800 disabled:from-logo-blue-300 disabled:via-logo-blue-300 disabled:to-logo-blue-300 disabled:ring-logo-blue-200",
  secondary:
    "border border-logo-blue-200 bg-white text-logo-blue-800 shadow-sm hover:border-logo-blue-400 hover:bg-logo-blue-50 hover:text-logo-blue-900 active:bg-logo-blue-100/70",
  ghost: "text-slate-600 hover:bg-logo-blue-50 hover:text-logo-blue-800 active:bg-logo-blue-100",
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
          : "border-logo-blue-200 text-slate-600 hover:border-logo-blue-400 hover:bg-logo-blue-50 hover:text-logo-blue-800",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
