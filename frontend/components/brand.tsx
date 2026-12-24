import { cn } from "@/lib/cn";

/** Cranfield crest mark — abstract shield with a gold keystone. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn("h-10 w-10 shrink-0", className)}>
      <path
        d="M20 2.5 34 7v11c0 9.2-5.9 16.4-14 19.5C11.9 34.4 6 27.2 6 18V7L20 2.5Z"
        fill="currentColor"
        opacity="0.16"
      />
      <path
        d="M20 2.5 34 7v11c0 9.2-5.9 16.4-14 19.5C11.9 34.4 6 27.2 6 18V7L20 2.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M20 10.5 26.5 13v5c0 4.6-2.8 8.3-6.5 10-3.7-1.7-6.5-5.4-6.5-10v-5L20 10.5Z" fill="#c79c3d" />
      <path d="M20 15v9M15.8 19.5h8.4" stroke="#0e2036" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function BrandLockup({ dark = false, compact = false }: { dark?: boolean; compact?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <BrandMark className={cn(compact ? "h-9 w-9" : "h-11 w-11", dark ? "text-navy-800" : "text-gold-300")} />
      <span className="min-w-0 leading-tight">
        <span
          className={cn(
            "block font-display text-[19px] font-bold tracking-tight",
            dark ? "text-navy-950" : "text-white",
          )}
        >
          Cranfield
        </span>
        <span
          className={cn(
            "block text-[10px] font-bold tracking-[0.22em] uppercase",
            dark ? "text-gold-700" : "text-gold-300/90",
          )}
        >
          Commonwealth Trust
        </span>
      </span>
    </span>
  );
}
