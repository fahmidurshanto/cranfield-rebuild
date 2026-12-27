"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import { getUser } from "@/lib/auth";
import {
  apiFetch,
  type ApiEnvelope,
  type LoginLogRecord,
  type LoginStats,
} from "@/lib/api";
import {
  Alert,
  Avatar,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  IconFolder,
  IconHistory,
  IconSearch,
  IconShield,
  IconUser,
  IconUsers,
  IconX,
  Input,
  PageHeader,
  Pager,
  Skeleton,
  StatCard,
  TableSkeleton,
  TableWrap,
  Td,
  Th,
  Thead,
  Tr,
} from "@/components/ui";

// Phase 3D admin login-log view over the existing userloginlogs records.
// A row only knows who signed in and when (UserId, DisplayName,
// LoginTime) — there is no success flag or IP in the data, and rows are
// written only after a successful password match, so every figure here
// counts successful sign-ins. The API is admin-only (403 for customers
// and the anonymous token); this page mirrors that with no nav entry and
// an administrators-only notice for direct visits.
export default function LoginLogsPage() {
  const me = getUser();
  const isAdmin = (me?.Roles || []).includes("admin");
  const [logs, setLogs] = useState<LoginLogRecord[]>([]);
  const [stats, setStats] = useState<LoginStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [keyword, setKeyword] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchLogs = useCallback(async (kw: string, pageNo: number, limit: number) => {
    const q = new URLSearchParams({ page: String(pageNo), limit: String(limit) });
    if (kw.trim()) q.set("keyword", kw.trim());
    const data = await apiFetch<ApiEnvelope<LoginLogRecord[]>>(
      `/auth/login-logs?${q.toString()}`,
    );
    return {
      rows: data.Data || [],
      total: data.TotalCount ?? (data.Data || []).length,
      page: data.Page ?? pageNo,
      totalPages: data.TotalPages ?? 0,
      stats: data.Stats ?? null,
    };
  }, []);

  const load = useCallback(
    (kw: string, pageNo = 1, limit = pageSize) => {
      setLoading(true);
      setError("");
      setAppliedKeyword(kw.trim());
      return fetchLogs(kw, pageNo, limit)
        .then((result) => {
          setLogs(result.rows);
          setTotal(result.total);
          setPage(result.page);
          setTotalPages(result.totalPages);
          if (result.stats) setStats(result.stats);
        })
        .catch((err) =>
          setError(err instanceof Error ? err.message : "Failed to load login logs"),
        )
        .finally(() => setLoading(false));
    },
    [fetchLogs, pageSize],
  );

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    fetchLogs("", 1, 20)
      .then((result) => {
        if (cancelled) return;
        setLogs(result.rows);
        setTotal(result.total);
        setPage(result.page);
        setTotalPages(result.totalPages);
        setStats(result.stats);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load login logs");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, fetchLogs]);

  if (!isAdmin) {
    return (
      <AppShell compactHero hero={<PageHeader tone="hero" eyebrow="Login logs" title="Login logs" />}>
        <div className="stagger space-y-6">
          <Card>
            <EmptyState
              icon={<IconHistory className="h-7 w-7" />}
              title="Administrators only"
              description="Sign-in history is visible to administrators. Customer accounts can view their own profile and documents."
              action={
                <div className="flex flex-wrap justify-center gap-2.5">
                  {me?.id && (
                    <ButtonLink href={`/users/${me.id}`} variant="gold">
                      <IconUser className="h-4.5 w-4.5" /> My profile
                    </ButtonLink>
                  )}
                  <ButtonLink href="/documents" variant="secondary">
                    <IconFolder className="h-4.5 w-4.5" /> My documents
                  </ButtonLink>
                </div>
              }
            />
          </Card>
        </div>
      </AppShell>
    );
  }

  const maxDaily = Math.max(1, ...(stats?.DailyLast14Days.map((d) => d.count) || [1]));

  return (
    <AppShell
      compactHero
      hero={
        <PageHeader
          tone="hero"
          eyebrow="Administrator"
          title="Login logs"
          description="Successful sign-ins on the existing login records — who signed in, and when."
        />
      }
    >
      <div className="stagger space-y-6">

        {error && <Alert>{error}</Alert>}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard
            label="Sign-ins today"
            value={stats ? stats.TodayLogins : <Skeleton className="h-9 w-16" />}
            hint={stats ? `${stats.Last24HoursLogins} in the last 24 hours` : "Loading…"}
            icon={<IconHistory className="h-5 w-5" />}
          />
          <StatCard
            label="Last 7 days"
            value={stats ? stats.Last7DaysLogins : <Skeleton className="h-9 w-16" />}
            hint={stats ? `${stats.Last6MonthsLogins} in the last 6 months` : "Loading…"}
            icon={<IconShield className="h-5 w-5" />}
            accent
          />
          <StatCard
            label="All-time sign-ins"
            value={stats ? stats.TotalLogins : <Skeleton className="h-9 w-16" />}
            hint="Successful sign-ins on record"
            icon={<IconUsers className="h-5 w-5" />}
          />
          <StatCard
            label="People who signed in"
            value={stats ? stats.UniqueUsers : <Skeleton className="h-9 w-16" />}
            hint="Distinct accounts in the log"
            icon={<IconUser className="h-5 w-5" />}
            accent
          />
        </div>

        {stats && (
          <Card className="px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-stretch gap-3">
                <span aria-hidden="true" className="w-1 shrink-0 rounded-full bg-gradient-to-b from-gold-300 to-gold-500" />
                <div>
                  <h2 className="font-display text-[17px] font-bold tracking-tight text-navy-950">
                    Daily sign-ins
                  </h2>
                  <p className="mt-0.5 text-[13px] text-slate-500">Last 14 days</p>
                </div>
              </div>
              <div
                className="flex items-end gap-1.5"
                role="img"
                aria-label={`Daily sign-ins, last 14 days: ${stats.DailyLast14Days.map((d) => `${d.date} ${d.count}`).join(", ")}`}
              >
                {stats.DailyLast14Days.map((day, i) => (
                  <div key={day.date} className="flex flex-col items-center gap-1.5">
                    <span
                      title={`${day.date}: ${day.count} sign-in${day.count === 1 ? "" : "s"}`}
                      className={
                        i === stats.DailyLast14Days.length - 1
                          ? "w-3 rounded-t bg-gold-500 transition-colors hover:bg-gold-400 sm:w-4"
                          : "w-3 rounded-t bg-navy-700 transition-colors hover:bg-gold-400 sm:w-4"
                      }
                      style={{ height: `${10 + Math.round((day.count / maxDaily) * 54)}px` }}
                    />
                    <span className="text-[10px] font-medium text-slate-400 tabular-nums">
                      {day.date.slice(8)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <form
              className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                void load(keyword);
              }}
            >
              <div className="relative min-w-56 flex-1 sm:max-w-md">
                <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-gold-600" />
                <Input
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Search by name…"
                  aria-label="Search login logs"
                  className="pl-10"
                />
                {keyword && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setKeyword("");
                      void load("");
                    }}
                    className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  >
                    <IconX className="h-4 w-4" />
                  </button>
                )}
              </div>
              <Button type="submit" variant="secondary" loading={loading && appliedKeyword !== ""}>
                Search
              </Button>
            </form>
            <p className="hidden text-sm font-semibold text-navy-800 sm:block" aria-live="polite">
              {loading
                ? "Loading login logs…"
                : `${total} sign-in${total === 1 ? "" : "s"}${appliedKeyword ? ` for “${appliedKeyword}”` : ""}`}
            </p>
          </div>

          {loading ? (
            <TableSkeleton rows={5} cols={3} />
          ) : logs.length === 0 ? (
            <EmptyState
              icon={<IconHistory className="h-7 w-7" />}
              title={appliedKeyword ? "No sign-ins match your search" : "No sign-ins yet"}
              description={
                appliedKeyword
                  ? `Nothing found for “${appliedKeyword}”. Try a different name.`
                  : "Successful sign-ins will appear here."
              }
              action={
                appliedKeyword ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setKeyword("");
                      void load("");
                    }}
                  >
                    Clear search
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <TableWrap tableClassName="min-w-[320px] md:min-w-[560px]">
              <Thead>
                <Th>Account</Th>
                <Th className="hidden sm:table-cell">Date</Th>
                <Th>Time</Th>
              </Thead>
              <tbody>
                {logs.map((log) => {
                  const when = log.LoginTime ? new Date(log.LoginTime) : null;
                  const name = log.DisplayName || "Portal user";
                  return (
                    <Tr key={log.ItemId} className="group">
                      <Td>
                        {log.UserId ? (
                          <Link
                            href={`/users/${log.UserId}`}
                            className="flex items-center gap-3.5"
                          >
                            <Avatar name={name} />
                            <span className="min-w-0 max-w-[168px] sm:max-w-none">
                              <span className="block truncate font-semibold text-navy-950 transition-colors group-hover:text-gold-700">
                                {name}
                              </span>
                              <span className="block text-[13px] text-slate-500 sm:hidden">
                                {when
                                  ? when.toLocaleDateString(undefined, {
                                      day: "numeric",
                                      month: "short",
                                      year: "numeric",
                                    })
                                  : "—"}
                              </span>
                            </span>
                          </Link>
                        ) : (
                          <span className="flex items-center gap-3.5">
                            <Avatar name={name} />
                            <span className="font-semibold text-navy-950">{name}</span>
                          </span>
                        )}
                      </Td>
                      <Td className="hidden text-slate-600 sm:table-cell">
                        {when
                          ? when.toLocaleDateString(undefined, {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </Td>
                      <Td className="text-slate-600 tabular-nums">
                        {when
                          ? when.toLocaleTimeString(undefined, {
                              hour: "numeric",
                              minute: "2-digit",
                            })
                          : "—"}
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </TableWrap>
          )}
          {!loading && logs.length > 0 && (
            <Pager
              page={page}
              totalPages={totalPages}
              total={total}
              pageSize={pageSize}
              itemCount={logs.length}
              loading={loading}
              onPageChange={(next) => void load(appliedKeyword, next)}
              onPageSizeChange={(size) => {
                setPageSize(size);
                void load(appliedKeyword, 1, size);
              }}
            />
          )}
        </Card>
      </div>
    </AppShell>
  );
}
