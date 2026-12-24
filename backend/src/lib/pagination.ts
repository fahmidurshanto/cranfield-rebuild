// Phase 3D shared list pagination for users / documents / login logs.
//
// Query contract (all list endpoints):
//   ?page=2&limit=20   (limit is the documented name)
//   ?page=2&size=20    (size = the pre-3D name, still accepted; limit wins)
// No params = page 1, limit 20. limit is clamped to 1..100, page to >= 1;
// non-numeric values fall back to the defaults instead of erroring, so old
// clients that send nothing (or junk) keep working.
//
// Response contract: the old envelope fields are untouched
// ({ IsSuccess, Data: [...], TotalCount }) and pagination meta is ADDED
// alongside them: Page, PageSize, TotalPages. TotalCount is always the
// exact filtered count (countDocuments), never the page length — that is
// what lets the dashboard show exact totals beyond one page.

export interface Paging {
  page: number;
  limit: number;
  skip: number;
}

export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;

function parsePositiveInt(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isFinite(value)) return null;
  return Math.floor(value);
}

export function parsePaging(
  query: Record<string, unknown> = {},
  defaultLimit: number = DEFAULT_PAGE_LIMIT,
): Paging {
  const rawLimit = parsePositiveInt(query.limit ?? query.size);
  const limit =
    rawLimit == null
      ? defaultLimit
      : Math.min(MAX_PAGE_LIMIT, Math.max(1, rawLimit));
  const rawPage = parsePositiveInt(query.page);
  const page = rawPage == null ? 1 : Math.max(1, rawPage);
  return { page, limit, skip: limit * (page - 1) };
}

export interface PageMeta {
  TotalCount: number;
  Page: number;
  PageSize: number;
  TotalPages: number;
}

export function pageMeta(total: number, paging: Paging): PageMeta {
  return {
    TotalCount: total,
    Page: paging.page,
    PageSize: paging.limit,
    TotalPages: total === 0 ? 0 : Math.ceil(total / paging.limit),
  };
}
