"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import { getUser, type SessionUser } from "@/lib/auth";
import {
  apiFetch,
  formatBytes,
  type ApiEnvelope,
  type FileRecord,
  type LoginLogRecord,
  type LoginStats,
  type UserRecord,
} from "@/lib/api";
import {
  Alert,
  Avatar,
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  IconArrowRight,
  IconFile,
  IconFolder,
  IconHistory,
  IconPlus,
  IconUser,
  IconUsers,
  Skeleton,
  StatusBadge,
} from "@/components/ui";

interface DashboardData {
  customers: UserRecord[] | null;
  files: FileRecord[] | null;
  recentLogins: LoginLogRecord[] | null;
  // Exact totals from the paginated APIs (Phase 3D): the lists above hold
  // only the recent page, these counts cover every record.
  customerTotal: number;
  activeCustomers: number;
  fileTotal: number;
  totalSize: number;
  loginStats: LoginStats | null;
}

function greetingFor(now: Date | null): string {
  if (!now) return "Welcome";
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatLoginTime(value?: string | null): string {
  if (!value) return "Sign-in recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sign-in recorded";
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function KpiCard({
  label,
  value,
  hint,
  children,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <Card className="p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-slate-600">{label}</p>
          <div className="mt-1 truncate text-[28px] leading-tight font-extrabold tracking-tight text-navy-950 tabular-nums">
            {value}
          </div>
          {hint && <p className="mt-1 truncate text-[13px] text-slate-500">{hint}</p>}
        </div>
        {children}
      </div>
    </Card>
  );
}

/** Gold sparkline over the real daily sign-in counts (last 14 days). */
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 92 + 2},${32 - (v / max) * 26}`)
    .join(" ");
  const last = points.split(" ").at(-1)?.split(",") || ["94", "32"];
  return (
    <svg
      viewBox="0 0 96 36"
      className="mt-3 hidden h-9 w-24 shrink-0 sm:block"
      role="img"
      aria-label={`Daily sign-ins, last 14 days: ${values.join(", ")}`}
    >
      <polyline
        points={points}
        fill="none"
        stroke="#c79c3d"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last[0]} cy={last[1]} r="3" fill="#c79c3d" />
    </svg>
  );
}

/** Line/area chart of the real DailyLast14Days sign-in counts. */
function SignInChart({ daily }: { daily: { date: string; count: number }[] }) {
  const width = 560;
  const height = 230;
  const pad = { left: 30, right: 14, top: 16, bottom: 30 };
  const max = Math.max(1, ...daily.map((d) => d.count));
  const x = (i: number) =>
    pad.left + (daily.length > 1 ? (i / (daily.length - 1)) * (width - pad.left - pad.right) : 0);
  const y = (v: number) => pad.top + (1 - v / max) * (height - pad.top - pad.bottom);
  const line = daily.map((d, i) => `${x(i)},${y(d.count)}`).join(" ");
  const area = `${pad.left},${y(0)} ${line} ${x(daily.length - 1)},${y(0)}`;
  const labelIdx = [0, Math.floor((daily.length - 1) / 2), daily.length - 1];
  const shortDate = (value: string) => {
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  };
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Daily sign-ins, last 14 days: ${daily.map((d) => `${d.date} ${d.count}`).join(", ")}`}
    >
      {[0, 0.5, 1].map((fraction) => (
        <g key={fraction}>
          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={y(max * fraction)}
            y2={y(max * fraction)}
            stroke="#e2e8f0"
            strokeWidth="1"
          />
          <text
            x={pad.left - 8}
            y={y(max * fraction) + 4}
            textAnchor="end"
            fontSize="11"
            fill="#94a3b8"
          >
            {Math.round(max * fraction)}
          </text>
        </g>
      ))}
      <polygon points={area} fill="#c79c3d" opacity="0.12" />
      <polyline
        points={line}
        fill="none"
        stroke="#c79c3d"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {daily.map((day, i) => (
        <circle key={day.date} cx={x(i)} cy={y(day.count)} r="3.5" fill="#0e2036" stroke="#fff" strokeWidth="1.5">
          <title>{`${day.date}: ${day.count} sign-in${day.count === 1 ? "" : "s"}`}</title>
        </circle>
      ))}
      {labelIdx.map((i) => (
        <text
          key={i}
          x={x(i)}
          y={height - 8}
          textAnchor={i === 0 ? "start" : i === daily.length - 1 ? "end" : "middle"}
          fontSize="11"
          fill="#94a3b8"
        >
          {shortDate(daily[i].date)}
        </text>
      ))}
    </svg>
  );
}

/** Donut of real active vs inactive customer accounts. */
function CustomerDonut({ active, total }: { active: number; total: number }) {
  const inactive = Math.max(0, total - active);
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const activeShare = total > 0 ? active / total : 0;
  return (
    <div>
      <div className="relative mx-auto h-[168px] w-[168px]">
        <svg viewBox="0 0 168 168" className="h-full w-full -rotate-90" role="img"
          aria-label={`${active} active and ${inactive} inactive of ${total} customers`}>
          <circle cx="84" cy="84" r={radius} fill="none" stroke="#e7cf8f" strokeWidth="26" />
          <circle
            cx="84"
            cy="84"
            r={radius}
            fill="none"
            stroke="#0e2036"
            strokeWidth="26"
            strokeDasharray={`${activeShare * circumference} ${circumference}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[30px] leading-none font-extrabold tracking-tight text-navy-950 tabular-nums">
            {total}
          </span>
          <span className="mt-1 text-[11px] font-bold tracking-[0.14em] text-slate-500 uppercase">
            Customers
          </span>
        </div>
      </div>
      <ul className="mt-4 space-y-1.5 text-sm">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-navy-900" />
          <span className="text-slate-600">Active accounts</span>
          <span className="ml-auto font-bold text-navy-950 tabular-nums">{active}</span>
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-gold-300" />
          <span className="text-slate-600">Inactive accounts</span>
          <span className="ml-auto font-bold text-navy-950 tabular-nums">{inactive}</span>
        </li>
      </ul>
    </div>
  );
}

export default function DashboardPage() {
  // Read the stored session only after mount: reading localStorage during
  // the server/first-client render made them disagree (hydration mismatch).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const user = useMemo<SessionUser | null>(() => (mounted ? getUser() : null), [mounted]);
  const now = useMemo<Date | null>(() => (mounted ? new Date() : null), [mounted]);
  const isAdmin = (user?.Roles || []).includes("admin");
  const [data, setData] = useState<DashboardData>({
    customers: null,
    files: null,
    recentLogins: null,
    customerTotal: 0,
    activeCustomers: 0,
    fileTotal: 0,
    totalSize: 0,
    loginStats: null,
  });
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    // Recent page only (limit=5); exact figures ride along as
    // TotalCount / ActiveCount / TotalSize, so nothing caps at 100.
    const filesReq = apiFetch<ApiEnvelope<FileRecord[]>>("/storage/getFiles?page=1&limit=5")
      .then((res) => ({
        rows: res.Data || [],
        total: res.TotalCount ?? (res.Data || []).length,
        totalSize: res.TotalSize ?? 0,
      }))
      .catch(() => null);
    const usersReq = isAdmin
      ? apiFetch<ApiEnvelope<UserRecord[]>>("/user/get?page=1&limit=5")
          .then((res) => ({
            rows: res.Data || [],
            total: res.TotalCount ?? (res.Data || []).length,
            active: res.ActiveCount ?? 0,
          }))
          .catch(() => null)
      : Promise.resolve(null);
    const loginReq = isAdmin
      ? apiFetch<ApiEnvelope<LoginStats>>("/auth/login-stats")
          .then((res) => res.Data)
          .catch(() => null)
      : Promise.resolve(null);
    const recentLoginsReq = isAdmin
      ? apiFetch<ApiEnvelope<LoginLogRecord[]>>("/auth/login-logs?page=1&limit=5")
          .then((res) => res.Data || [])
          .catch(() => null)
      : Promise.resolve(null);
    Promise.all([usersReq, filesReq, loginReq, recentLoginsReq])
      .then(([customers, files, loginStats, recentLogins]) => {
        if (cancelled) return;
        if (files === null && (!isAdmin || customers === null)) {
          setError("Some dashboard figures could not be loaded. Your records are unaffected.");
        }
        setData({
          customers: customers?.rows ?? null,
          files: files?.rows ?? null,
          recentLogins,
          customerTotal: customers?.total ?? 0,
          activeCustomers: customers?.active ?? 0,
          fileTotal: files?.total ?? 0,
          totalSize: files?.totalSize ?? 0,
          loginStats,
        });
      })
      .catch(() => {
        if (!cancelled) setError("Dashboard figures could not be loaded right now.");
      });
    return () => {
      cancelled = true;
    };
  }, [user, isAdmin]);

  const loading = data.files === null && !error;
  const files = data.files || [];
  const customers = data.customers || [];
  const recentFiles = files.slice(0, 5);
  const loginStats = data.loginStats;
  const firstName = (user?.DisplayName || "").split(" ")[0];
  const today = now
    ? now.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })
    : "—";

  const heroMeta: [string, string][] = isAdmin
    ? [
        ["Role", "Administrator"],
        ["Customers", loading ? "—" : String(data.customerTotal)],
        ["Documents", loading ? "—" : String(data.fileTotal)],
        ["Today", today],
      ]
    : [
        ["Role", "Customer"],
        ["My documents", loading ? "—" : String(data.fileTotal)],
        ["Storage used", loading ? "—" : formatBytes(data.totalSize)],
        ["Today", today],
      ];

  const hero = (
    <div className="grid items-center gap-8 lg:grid-cols-[1fr_360px]">
      <div className="min-w-0">
        <p className="text-[12px] font-bold tracking-[0.24em] text-gold-300 uppercase">
          {isAdmin ? "Administrator overview" : "Customer portal"}
        </p>
        <h1 className="mt-3 font-display text-4xl leading-[1.12] font-bold tracking-tight text-white sm:text-5xl">
          {greetingFor(now)}
          {firstName ? `, ${firstName}` : ""}.
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-navy-200">
          Cranfield Commonwealth Trust Limited ·{" "}
          {isAdmin
            ? "Customers, documents and sign-in activity on the existing records."
            : "Your profile and documents, exactly as they were — in a calmer new home."}
        </p>
        <dl className="mt-8 grid grid-cols-2 gap-x-4 gap-y-4 sm:flex sm:flex-wrap">
          {heroMeta.map(([label, value], i) => (
            <div
              key={label}
              className={
                i === 0
                  ? "sm:pr-6"
                  : "sm:border-l sm:border-white/15 sm:pr-6 sm:pl-6"
              }
            >
              <dt className="text-[11px] font-semibold tracking-[0.14em] text-navy-300 uppercase">
                {label}
              </dt>
              <dd className="mt-1 text-sm font-bold text-white tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Glass stat card — real figures only, with a real destination. */}
      <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-6 shadow-lift backdrop-blur-md">
        {isAdmin ? (
          <>
            <p className="text-sm font-semibold text-navy-200">Sign-ins · Last 24 hours</p>
            {loading ? (
              <Skeleton className="mt-3 h-12 w-24 bg-white/15" />
            ) : (
              <p className="mt-1 text-[44px] leading-tight font-extrabold tracking-tight text-white tabular-nums">
                {loginStats ? loginStats.Last24HoursLogins : "—"}
              </p>
            )}
            <p className="mt-1 text-sm text-gold-300">
              {loginStats
                ? `${loginStats.Last7DaysLogins} in the last 7 days · ${loginStats.Last6MonthsLogins} in 6 months`
                : loading
                  ? "Loading sign-in activity…"
                  : "Sign-in statistics could not be loaded."}
            </p>
            <ButtonLink href="/login-logs" variant="gold" className="mt-5 min-h-11 w-full">
              View login logs
            </ButtonLink>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold text-navy-200">My documents</p>
            {loading ? (
              <Skeleton className="mt-3 h-12 w-24 bg-white/15" />
            ) : (
              <p className="mt-1 text-[44px] leading-tight font-extrabold tracking-tight text-white tabular-nums">
                {data.fileTotal}
              </p>
            )}
            <p className="mt-1 text-sm text-gold-300">
              {loading ? "Loading your documents…" : `${formatBytes(data.totalSize)} stored on your records`}
            </p>
            <ButtonLink href="/documents" variant="gold" className="mt-5 min-h-11 w-full">
              Open my documents
            </ButtonLink>
          </>
        )}
      </div>
    </div>
  );

  const recentDocumentsCard = (
    <Card className={isAdmin ? "lg:col-span-3" : "lg:col-span-2"}>
      <CardHeader
        title={isAdmin ? "Recent documents" : "My recent documents"}
        description="Latest files on record"
        action={
          <Link
            href="/documents"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-navy-700 transition-colors hover:bg-navy-50 hover:text-navy-900"
          >
            View all <IconArrowRight className="h-4 w-4" />
          </Link>
        }
      />
      {loading ? (
        <div className="space-y-3 px-6 py-5" role="status" aria-label="Loading documents">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : recentFiles.length === 0 ? (
        <EmptyState
          icon={<IconFolder className="h-7 w-7" />}
          title="No documents yet"
          description="Upload the first document and it will appear here."
          action={
            <ButtonLink href="/documents" size="sm">
              <IconPlus className="h-4 w-4" /> Upload document
            </ButtonLink>
          }
        />
      ) : (
        <ul className="divide-y divide-slate-100">
          {recentFiles.map((file) => (
            <li key={file.ItemId}>
              <Link
                href="/documents"
                className="flex min-h-14 items-center gap-3.5 px-5 py-3 transition-colors hover:bg-navy-50/60 sm:px-6"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-600">
                  <IconFile className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">
                    {file.FileName}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {formatBytes(file.FileSize)}
                    {file.createdAt
                      ? ` · ${new Date(file.createdAt).toLocaleDateString(undefined, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}`
                      : ""}
                  </span>
                </span>
                <IconArrowRight className="h-4 w-4 shrink-0 text-slate-300" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  return (
    <AppShell hero={hero}>
      <div className="stagger space-y-4 sm:space-y-5">
        {error && <Alert tone="info">{error}</Alert>}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {isAdmin ? (
            <>
              <KpiCard
                label="Customers"
                value={loading ? <Skeleton className="h-9 w-16" /> : data.customerTotal}
                hint={
                  loading
                    ? "Loading…"
                    : `${data.activeCustomers} active · ${data.customerTotal - data.activeCustomers} inactive`
                }
              />
              <KpiCard
                label="Documents"
                value={loading ? <Skeleton className="h-9 w-16" /> : data.fileTotal}
                hint={loading ? "Loading…" : `${formatBytes(data.totalSize)} stored`}
              />
              <KpiCard
                label="Sign-ins · Last 7 days"
                value={
                  loading ? (
                    <Skeleton className="h-9 w-16" />
                  ) : loginStats ? (
                    loginStats.Last7DaysLogins
                  ) : (
                    "—"
                  )
                }
                hint={
                  loginStats
                    ? `${loginStats.UniqueUsers} unique users all time`
                    : "Sign-in statistics unavailable"
                }
              >
                {loginStats && (
                  <Sparkline values={loginStats.DailyLast14Days.map((d) => d.count)} />
                )}
              </KpiCard>
              <KpiCard
                label="Sign-ins · Last 6 months"
                value={
                  loading ? (
                    <Skeleton className="h-9 w-16" />
                  ) : loginStats ? (
                    loginStats.Last6MonthsLogins
                  ) : (
                    "—"
                  )
                }
                hint={
                  loginStats
                    ? `${loginStats.TotalLogins} sign-ins all time`
                    : "Sign-in statistics unavailable"
                }
              />
            </>
          ) : (
            <>
              <KpiCard
                label="My documents"
                value={loading ? <Skeleton className="h-9 w-16" /> : data.fileTotal}
                hint={loading ? "Loading…" : data.fileTotal ? "On your existing file records" : "No documents yet"}
              />
              <KpiCard
                label="Storage used"
                value={loading ? <Skeleton className="h-9 w-24" /> : formatBytes(data.totalSize)}
                hint="Across my documents"
              />
              <KpiCard
                label="My account"
                value={<span className="text-[22px]">{user?.DisplayName || "Customer"}</span>}
                hint={user?.Email || ""}
              />
              <KpiCard label="Access" value="Customer" hint="Profile and documents" />
            </>
          )}
        </div>

        {isAdmin ? (
          <>
            <div className="grid items-stretch gap-4 lg:grid-cols-3">
              <Card className="p-5 sm:p-6 lg:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold tracking-tight text-navy-950">
                      Sign-in activity
                    </h2>
                    <p className="mt-0.5 text-[13px] text-slate-500">
                      Customer accounts and daily sign-ins · Last 14 days
                    </p>
                  </div>
                  <Link
                    href="/login-logs"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-navy-700 transition-colors hover:bg-navy-50 hover:text-navy-900"
                  >
                    Login logs <IconArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                {loading ? (
                  <div className="space-y-3 py-6" role="status" aria-label="Loading sign-in activity">
                    <Skeleton className="h-48 w-full" />
                  </div>
                ) : (
                  <div className="mt-5 grid items-center gap-6 sm:grid-cols-[200px_1fr]">
                    <CustomerDonut active={data.activeCustomers} total={data.customerTotal} />
                    {loginStats ? (
                      <SignInChart daily={loginStats.DailyLast14Days} />
                    ) : (
                      <p className="text-sm text-slate-500">
                        Daily sign-in figures could not be loaded.
                      </p>
                    )}
                  </div>
                )}
                {loginStats && (
                  <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                    <span className="font-bold text-navy-950 tabular-nums">
                      {loginStats.DailyLast14Days.reduce((sum, d) => sum + d.count, 0)}
                    </span>{" "}
                    sign-ins in the last 14 days ·{" "}
                    <span className="font-bold text-navy-950 tabular-nums">
                      {loginStats.Last24HoursLogins}
                    </span>{" "}
                    in the last 24 hours
                  </p>
                )}
              </Card>

              <Card className="flex flex-col p-5 sm:p-6">
                <h2 className="font-display text-xl font-bold tracking-tight text-navy-950">
                  Recent sign-in activity
                </h2>
                <p className="mt-0.5 text-[13px] text-slate-500">Latest successful sign-ins</p>
                {loading ? (
                  <div className="space-y-3 py-5" role="status" aria-label="Loading recent sign-ins">
                    {[0, 1, 2].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : !data.recentLogins || data.recentLogins.length === 0 ? (
                  <p className="py-6 text-sm text-slate-500">
                    No sign-in activity could be loaded.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-4">
                    {data.recentLogins.map((log) => (
                      <li key={log.ItemId} className="flex items-center gap-3.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy-900 text-gold-300">
                          <IconHistory className="h-5 w-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-navy-950">
                            {log.DisplayName || "Portal user"}
                          </span>
                          <span className="block text-xs text-slate-500">
                            Signed in · {formatLoginTime(log.LoginTime)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-auto pt-5">
                  <ButtonLink href="/login-logs" variant="secondary" className="w-full">
                    View all login logs <IconArrowRight className="h-4 w-4" />
                  </ButtonLink>
                </div>
              </Card>
            </div>

            <div className="grid items-start gap-4 lg:grid-cols-5">
              {recentDocumentsCard}
              <Card className="lg:col-span-2">
                <CardHeader
                  title="Customers"
                  description="Recently listed accounts"
                  action={
                    <Link
                      href="/users"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-navy-700 transition-colors hover:bg-navy-50 hover:text-navy-900"
                    >
                      View all <IconArrowRight className="h-4 w-4" />
                    </Link>
                  }
                />
                {loading ? (
                  <div className="space-y-3 px-6 py-5" role="status" aria-label="Loading customers">
                    {[0, 1, 2].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : customers.length === 0 ? (
                  <EmptyState
                    icon={<IconUsers className="h-7 w-7" />}
                    title="No customers yet"
                    description="Create the first customer account."
                    action={
                      <ButtonLink href="/users" size="sm">
                        <IconPlus className="h-4 w-4" /> New customer
                      </ButtonLink>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {customers.slice(0, 5).map((customer) => (
                      <li key={customer.ItemId}>
                        <Link
                          href={`/users/${customer.ItemId}`}
                          className="flex min-h-14 items-center gap-3.5 px-5 py-3 transition-colors hover:bg-navy-50/60 sm:px-6"
                        >
                          <Avatar name={customer.DisplayName} email={customer.Email} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-slate-900">
                              {customer.DisplayName || customer.Email || "Customer"}
                            </span>
                            <span className="block truncate text-xs text-slate-500">
                              {customer.NameOfCompany || customer.Email || "—"}
                            </span>
                          </span>
                          <StatusBadge active={customer.Active} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </>
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-3">
            {recentDocumentsCard}
            <Card className="overflow-hidden">
              <div className="relative bg-gradient-to-br from-navy-800 to-navy-950 px-6 py-6">
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    backgroundImage:
                      "radial-gradient(300px 180px at 90% -20%, rgb(199 156 61 / 0.35), transparent 65%)",
                  }}
                />
                <div className="relative flex items-center gap-4">
                  <Avatar name={user?.DisplayName} email={user?.Email} size="lg" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-xl font-bold text-white">
                      {user?.DisplayName || "Customer"}
                    </p>
                    <p className="truncate text-sm text-navy-200">{user?.Email}</p>
                  </div>
                </div>
              </div>
              <div className="space-y-2.5 px-6 py-5">
                <p className="text-sm leading-relaxed text-slate-600">
                  Your details and trust fields are managed with your administrator. Keep your
                  contact information up to date in your profile.
                </p>
                {user?.id && (
                  <ButtonLink href={`/users/${user.id}`} variant="secondary" className="w-full">
                    <IconUser className="h-4.5 w-4.5" /> Review my profile
                  </ButtonLink>
                )}
                <ButtonLink href="/documents" className="w-full">
                  <IconFolder className="h-4.5 w-4.5" /> Open my documents
                </ButtonLink>
              </div>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
