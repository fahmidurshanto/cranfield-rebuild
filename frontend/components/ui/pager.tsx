"use client";

import { cn } from "@/lib/cn";
import { Button } from "./button";

// Phase 3D reusable pager for server-paginated lists (customers,
// documents, login logs). Still shown on a single page so the row count
// and page-size selector stay discoverable. Page size choices are
// optional: pass onPageSizeChange to show the selector.
export interface PagerProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  /** Rows on the current page, for the "Showing x–y of z" label. */
  itemCount: number;
  loading?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  className?: string;
}

export function Pager({
  page,
  totalPages,
  total,
  pageSize,
  itemCount,
  loading = false,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  className,
}: PagerProps) {
  if (total === 0) return null;
  const first = itemCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = itemCount === 0 ? 0 : first + itemCount - 1;
  const canPrev = page > 1 && !loading;
  const canNext = page < totalPages && !loading;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 border-t border-slate-100 px-5 py-3.5 sm:px-6",
        className,
      )}
    >
      <p className="text-[13px] font-medium text-slate-500" aria-live="polite">
        Showing{" "}
        <span className="font-bold text-navy-950 tabular-nums">
          {first}–{last}
        </span>{" "}
        of <span className="font-bold text-navy-950 tabular-nums">{total}</span>
        {totalPages > 1 && (
          <>
            {" · "}Page{" "}
            <span className="font-bold text-navy-950 tabular-nums">
              {page} of {totalPages}
            </span>
          </>
        )}
      </p>
      <div className="ml-auto flex items-center gap-2">
        {onPageSizeChange && (
          <label className="flex items-center gap-1.5 text-[13px] font-medium text-slate-500">
            <span className="hidden sm:inline">Per page</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              disabled={loading}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="min-h-9 cursor-pointer rounded-lg border border-logo-blue-200 bg-white px-2 text-[13px] font-semibold text-logo-blue-900 shadow-sm transition-colors hover:border-logo-blue-400 focus:border-logo-blue-500 focus:ring-2 focus:ring-logo-blue-100 focus:outline-none disabled:opacity-60"
            >
              {pageSizeOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        )}
        <Button
          variant="secondary"
          size="sm"
          disabled={!canPrev}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="m14.5 5.5-6.5 6.5 6.5 6.5" />
          </svg>
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={!canNext}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          Next
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
          </svg>
        </Button>
      </div>
    </div>
  );
}
