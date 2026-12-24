"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import { getUser } from "@/lib/auth";
import {
  apiFetch,
  formatBytes,
  type ApiEnvelope,
  type FileRecord,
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
  IconShield,
  IconUser,
  IconUsers,
  PageHeader,
  Skeleton,
  StatCard,
  StatusBadge,
} from "@/components/ui";

interface DashboardData {
  customers: UserRecord[] | null;
  files: FileRecord[] | null;
  // Exact totals from the paginated APIs (Phase 3D): the lists above hold
  // only the recent page, these counts cover every record.
  customerTotal: number;
  activeCustomers: number;
  fileTotal: number;
  totalSize: number;
  loginStats: LoginStats | null;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const user = getUser();
  const isAdmin = (user?.Roles || []).includes("admin");
  const [data, setData] = useState<DashboardData>({
    customers: null,
    files: null,
    customerTotal: 0,
    activeCustomers: 0,
    fileTotal: 0,
    totalSize: 0,
    loginStats: null,
  });
  const [error, setError] = useState("");

  useEffect(() => {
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
    Promise.all([usersReq, filesReq, loginReq])
      .then(([customers, files, loginStats]) => {
        if (cancelled) return;
        if (files === null && (!isAdmin || customers === null)) {
          setError("Some dashboard figures could not be loaded. Your records are unaffected.");
        }
        setData({
          customers: customers?.rows ?? null,
          files: files?.rows ?? null,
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
  }, [isAdmin]);

  const loading = data.files === null && !error;
  const files = data.files || [];
  const customers = data.customers || [];
  const activeCustomers = data.activeCustomers;
  const totalSize = data.totalSize;
  const recentFiles = files.slice(0, 5);
  const loginStats = data.loginStats;
  const maxDaily = Math.max(1, ...(loginStats?.DailyLast14Days.map((d) => d.count) || [1]));
  const firstName = (user?.DisplayName || "").split(" ")[0];

  return (
    <AppShell>
      <div className="stagger space-y-6">
        <PageHeader
          eyebrow={isAdmin ? "Administrator" : "Customer portal"}
          title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
          description={
            isAdmin
              ? "Customers and documents, on the same records as the previous portal."
              : "Your profile and documents, exactly as they were — in a calmer new home."
          }
          actions={
            isAdmin ? (
              <>
                <ButtonLink href="/documents" variant="secondary">
                  <IconFolder className="h-4.5 w-4.5" /> Documents
                </ButtonLink>
                <ButtonLink href="/users">
                  <IconPlus className="h-4.5 w-4.5" /> New customer
                </ButtonLink>
              </>
            ) : (
              <>
                {user?.id && (
                  <ButtonLink href={`/users/${user.id}`} variant="secondary">
                    <IconUser className="h-4.5 w-4.5" /> My profile
                  </ButtonLink>
                )}
                <ButtonLink href="/documents">
                  <IconFolder className="h-4.5 w-4.5" /> My documents
                </ButtonLink>
              </>
            )
          }
        />

        {error && <Alert tone="info">{error}</Alert>}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {isAdmin ? (
            <>
              <StatCard
                label="Customers"
                value={loading ? <Skeleton className="h-9 w-16" /> : data.customerTotal}
                hint={loading ? "Loading…" : `${activeCustomers} active, ${data.customerTotal - activeCustomers} inactive`}
                icon={<IconUsers className="h-5 w-5" />}
              />
              <StatCard
                label="Active accounts"
                value={loading ? <Skeleton className="h-9 w-16" /> : activeCustomers}
                hint="Able to sign in to the portal"
                icon={<IconShield className="h-5 w-5" />}
                accent
              />
            </>
          ) : (
            <>
              <StatCard
                label="My account"
                value={<span className="text-2xl">{user?.DisplayName || "Customer"}</span>}
                hint={user?.Email}
                icon={<IconUser className="h-5 w-5" />}
              />
              <StatCard
                label="Access"
                value={<span className="text-2xl">Customer</span>}
                hint="Profile and documents"
                icon={<IconShield className="h-5 w-5" />}
                accent
              />
            </>
          )}
          <StatCard
            label={isAdmin ? "Documents" : "My documents"}
            value={loading ? <Skeleton className="h-9 w-16" /> : data.fileTotal}
            hint={loading ? "Loading…" : data.fileTotal ? "Stored on existing file records" : "No documents yet"}
            icon={<IconFolder className="h-5 w-5" />}
          />
          <StatCard
            label="Storage used"
            value={loading ? <Skeleton className="h-9 w-24" /> : formatBytes(totalSize)}
            hint="Across all documents"
            icon={<IconFile className="h-5 w-5" />}
            accent
          />
        </div>

        {isAdmin && loginStats && (
          <Card className="px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
                  <IconHistory className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] font-bold tracking-[0.14em] text-slate-500 uppercase">
                    Login activity
                  </p>
                  <Link
                    href="/login-logs"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-navy-700 transition-colors hover:text-navy-900"
                  >
                    View login logs <IconArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
              {(
                [
                  ["Today", loginStats.TodayLogins],
                  ["Last 7 days", loginStats.Last7DaysLogins],
                  ["Last 6 months", loginStats.Last6MonthsLogins],
                  ["All time", loginStats.TotalLogins],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <p className="font-display text-2xl font-bold tracking-tight text-navy-950 tabular-nums">
                    {value}
                  </p>
                  <p className="text-xs text-slate-500">{label}</p>
                </div>
              ))}
              <div
                className="ml-auto hidden items-end gap-1 sm:flex"
                role="img"
                aria-label={`Daily sign-ins, last 14 days: ${loginStats.DailyLast14Days.map((d) => d.count).join(", ")}`}
              >
                {loginStats.DailyLast14Days.map((day) => (
                  <span
                    key={day.date}
                    title={`${day.date}: ${day.count} sign-in${day.count === 1 ? "" : "s"}`}
                    className="w-2.5 rounded-t bg-navy-200 transition-colors hover:bg-gold-400"
                    style={{ height: `${8 + Math.round((day.count / maxDaily) * 36)}px` }}
                  />
                ))}
              </div>
            </div>
          </Card>
        )}

        <div className="grid items-start gap-4 lg:grid-cols-5">
          <Card className="lg:col-span-3">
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

          {isAdmin ? (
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
          ) : (
            <Card className="overflow-hidden lg:col-span-2">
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
          )}
        </div>
      </div>
    </AppShell>
  );
}
