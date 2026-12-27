import { cn } from "@/lib/cn";

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <section
      className={cn(
        "min-w-0 rounded-2xl border border-slate-200/80 bg-white shadow-card",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6",
        className,
      )}
    >
      <div className="min-w-0">
        <h2 className="text-[15px] font-bold tracking-tight text-navy-950">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  accent = false,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <Card className="group p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-bold tracking-[0.14em] text-slate-500 uppercase">{label}</p>
        <span
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105",
            accent ? "bg-gold-100 text-gold-700" : "bg-navy-50 text-navy-700",
          )}
        >
          {icon}
        </span>
      </div>
      <div className="mt-2 font-display text-2xl font-bold tracking-tight text-navy-950 tabular-nums sm:text-3xl">
        {value}
      </div>
      {hint && <p className="mt-1 text-xs text-slate-500 sm:text-[13px]">{hint}</p>}
    </Card>
  );
}
