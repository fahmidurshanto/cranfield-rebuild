export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] text-gold-600 uppercase">
            <span className="h-px w-6 bg-gold-500" aria-hidden="true" />
            {eyebrow}
          </p>
        )}
        <h1 className="mt-1.5 font-display text-[28px] leading-tight font-bold tracking-tight text-navy-950 sm:text-[32px]">
          {title}
        </h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
