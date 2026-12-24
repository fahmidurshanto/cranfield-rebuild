import { cn } from "@/lib/cn";

export type BadgeTone = "navy" | "gold" | "green" | "red" | "slate";

const TONES: Record<BadgeTone, string> = {
  navy: "bg-navy-50 text-navy-700 ring-navy-200/70",
  gold: "bg-gold-100 text-gold-700 ring-gold-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
  red: "bg-red-50 text-red-700 ring-red-200/80",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function Badge({
  tone = "slate",
  dot = false,
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        TONES[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function StatusBadge({ active }: { active?: boolean | null }) {
  return (
    <Badge tone={active ? "green" : "slate"} dot>
      {active ? "Active" : "Inactive"}
    </Badge>
  );
}

/** Meaningful role chips; legacy filler roles stay in the data, not the UI. */
export function RoleBadges({ roles }: { roles?: string[] }) {
  const shown = (roles || []).filter((r) => r === "admin" || r === "customer");
  const list = shown.length ? shown : (roles || []).slice(0, 1);
  if (!list.length) return <span className="text-slate-400">—</span>;
  return (
    <span className="inline-flex flex-wrap gap-1.5" title={(roles || []).join(", ")}>
      {list.map((role) => (
        <Badge key={role} tone={role === "admin" ? "gold" : "navy"} className="capitalize">
          {role}
        </Badge>
      ))}
    </span>
  );
}
