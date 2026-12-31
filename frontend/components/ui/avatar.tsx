import { cn } from "@/lib/cn";

const PALETTES = [
  "bg-logo-blue-700 text-gold-300",
  "bg-navy-600 text-navy-50",
  "bg-logo-blue-500 text-white",
  "bg-navy-950 text-gold-200",
  "bg-logo-blue-100 text-logo-blue-900",
];

export function initialsOf(name?: string | null, email?: string | null): string {
  const source = (name || email || "?").trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function Avatar({
  name,
  email,
  size = "md",
  className,
}: {
  name?: string | null;
  email?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const seed = (name || email || "").split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const sizes = {
    sm: "h-8 w-8 text-[11px]",
    md: "h-10 w-10 text-[13px]",
    lg: "h-14 w-14 text-lg",
  } as const;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-wide ring-2 ring-white",
        PALETTES[seed % PALETTES.length],
        sizes[size],
        className,
      )}
    >
      {initialsOf(name, email)}
    </span>
  );
}
