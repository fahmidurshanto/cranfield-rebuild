import { cn } from "@/lib/cn";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  tone = "default",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  /** "hero" renders the same header in white/gold on the navy hero band. */
  tone?: "default" | "hero";
}) {
  const hero = tone === "hero";
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p
            className={cn(
              "flex items-center gap-2 font-bold uppercase",
              hero
                ? "text-[12px] tracking-[0.24em] text-gold-300"
                : "text-[11px] tracking-[0.18em] text-logo-blue-600",
            )}
          >
            <span className={cn("h-px w-6", hero ? "bg-gradient-to-r from-logo-blue-400 to-gold-400" : "bg-logo-blue-600")} aria-hidden="true" />
            {eyebrow}
          </p>
        )}
        <h1
          className={cn(
            "mt-1.5 font-display leading-tight font-bold tracking-tight",
            hero ? "text-[32px] text-white sm:text-[40px]" : "text-[28px] text-navy-950 sm:text-[32px]",
          )}
        >
          {title}
        </h1>
        {description && (
          <p className={cn("mt-1.5 max-w-2xl text-sm", hero ? "text-navy-200" : "text-slate-500")}>
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
