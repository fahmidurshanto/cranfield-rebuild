"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import { PortalMessageBanners } from "@/components/portal-messages/PortalMessages";
import { getUser, type SessionUser } from "@/lib/auth";
import { apiFetch, type ApiEnvelope, type LoginStats } from "@/lib/api";
import {
  Alert,
  Card,
  IconArrowRight,
  IconFile,
  IconFolder,
  IconShield,
  IconUser,
  IconUsers,
  Skeleton,
} from "@/components/ui";

function greetingFor(now: Date | null): string {
  if (!now) return "Welcome";
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** Bar timeline of the real daily sign-in counts (last 14 days). */
function LoginTimeline({ daily }: { daily: { date: string; count: number }[] }) {
  const width = 720;
  const height = 260;
  const pad = { left: 34, right: 14, top: 16, bottom: 34 };
  const max = Math.max(1, ...daily.map((d) => d.count));
  const slot = (width - pad.left - pad.right) / Math.max(1, daily.length);
  const barW = Math.min(30, slot * 0.62);
  const y = (v: number) => pad.top + (1 - v / max) * (height - pad.top - pad.bottom);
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
      aria-label={`User login timeline, daily sign-ins last 14 days: ${daily
        .map((d) => `${d.date} ${d.count}`)
        .join(", ")}`}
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
          <text x={pad.left - 8} y={y(max * fraction) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">
            {Math.round(max * fraction)}
          </text>
        </g>
      ))}
      {daily.map((day, i) => {
        const cx = pad.left + slot * i + slot / 2;
        return (
          <g key={day.date}>
            <rect
              x={cx - barW / 2}
              y={y(day.count)}
              width={barW}
              height={Math.max(2, y(0) - y(day.count))}
              rx="4"
              fill={i === daily.length - 1 ? "#c79c3d" : "#0e2036"}
            >
              <title>{`${day.date}: ${day.count} login${day.count === 1 ? "" : "s"}`}</title>
            </rect>
            {(i === 0 || i === Math.floor((daily.length - 1) / 2) || i === daily.length - 1) && (
              <text
                x={cx}
                y={height - 10}
                textAnchor={i === 0 ? "start" : i === daily.length - 1 ? "end" : "middle"}
                fontSize="11"
                fill="#94a3b8"
              >
                {shortDate(day.date)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function DashboardPage() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const user = useMemo<SessionUser | null>(() => (mounted ? getUser() : null), [mounted]);
  const now = useMemo<Date | null>(() => (mounted ? new Date() : null), [mounted]);
  const isAdmin = (user?.Roles || []).includes("admin");
  const [stats, setStats] = useState<LoginStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user || !isAdmin) return;
    let cancelled = false;
    apiFetch<ApiEnvelope<LoginStats>>("/auth/login-stats")
      .then((res) => {
        if (!cancelled) setStats(res.Data);
      })
      .catch(() => {
        if (!cancelled) setError("Login statistics could not be loaded right now.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, isAdmin]);

  const firstName = (user?.DisplayName || "").split(" ")[0];
  const hero = (
    <div className="min-w-0">
      <p className="text-[12px] font-bold tracking-[0.24em] text-gold-300 uppercase">
        {isAdmin ? "Administrator overview" : "Customer portal"}
      </p>
      <h1 className="mt-3 font-display text-4xl leading-[1.12] font-bold tracking-tight text-white sm:text-5xl">
        {greetingFor(now)}
        {firstName ? `, ${firstName}` : ""}.
      </h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-navy-200">
        Cranfield Commonwealth Trust Limited
      </p>
    </div>
  );

  if (!isAdmin) {
    // Old Angular customer dashboard: five cards into the customer's own
    // record — Personal, Financial Summary, Entities, Service Analysis,
    // Documents. No extra figures.
    const cards = user?.id
      ? [
          { label: "Personal", href: `/users/${user.id}`, icon: <IconUser className="h-6 w-6" /> },
          { label: "Financial Summary", href: `/users/${user.id}`, icon: <IconFile className="h-6 w-6" /> },
          { label: "Entities", href: `/users/${user.id}`, icon: <IconUsers className="h-6 w-6" /> },
          { label: "Service Analysis", href: `/users/${user.id}`, icon: <IconShield className="h-6 w-6" /> },
          { label: "Documents", href: `/users/${user.id}/document`, icon: <IconFolder className="h-6 w-6" /> },
        ]
      : [];
    return (
      <AppShell hero={hero}>
        <div className="space-y-4 sm:space-y-5">
          <PortalMessageBanners />
        <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <Link key={card.label} href={card.href} className="group">
              <Card className="flex items-center gap-4 p-6 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-logo-blue-300 group-hover:shadow-lift">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-logo-blue-500 to-logo-blue-900 text-gold-300 shadow-[0_10px_24px_-10px_rgb(13_79_156/0.9)] ring-1 ring-gold-400/60 ring-inset">
                  {card.icon}
                </span>
                <span className="min-w-0 flex-1 font-display text-lg font-bold tracking-tight text-navy-950">
                  {card.label}
                </span>
                <IconArrowRight className="h-5 w-5 shrink-0 text-slate-300 transition-colors group-hover:text-logo-blue-600" />
              </Card>
            </Link>
          ))}
        </div>
        </div>
      </AppShell>
    );
  }

  // Old live admin dashboard exactly: three login stat cards and the
  // user login timeline chart — in the new navy/gold design.
  const statCards: [string, number | undefined][] = [
    ["In last 24 hours", stats?.Last24HoursLogins],
    ["In last 1 week", stats?.Last7DaysLogins],
    ["In last 6 months", stats?.Last6MonthsLogins],
  ];
  return (
    <AppShell hero={hero}>
      <div className="stagger space-y-4 sm:space-y-5">
        {error && <Alert tone="info">{error}</Alert>}
        <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
          {statCards.map(([label, value]) => (
            <Card key={label} className="p-6">
              {loading ? (
                <Skeleton className="h-11 w-16" />
              ) : (
                <p className="text-[40px] leading-none font-extrabold tracking-tight text-navy-950 tabular-nums">
                  {value ?? "—"}
                </p>
              )}
              <p className="mt-2 text-sm font-bold text-navy-800">Login</p>
              <p className="text-[13px] text-slate-500">{label}</p>
            </Card>
          ))}
        </div>
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-xl font-bold tracking-tight text-navy-950">
            User login timeline
          </h2>
          {loading ? (
            <Skeleton className="mt-5 h-56 w-full" />
          ) : stats ? (
            <div className="mt-4">
              <LoginTimeline daily={stats.DailyLast14Days} />
            </div>
          ) : (
            <p className="py-6 text-sm text-slate-500">Timeline could not be loaded.</p>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
