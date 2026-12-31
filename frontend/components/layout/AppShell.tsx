"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { clearSession, getToken, type SessionUser } from "@/lib/auth";
import { apiFetch, logoutSession } from "@/lib/api";
import { BrandMark } from "@/components/brand";
import {
  PortalMessageBadge,
  PortalMessagesProvider,
} from "@/components/portal-messages/PortalMessages";
import { CornerMotif } from "@/components/geometric-motif";
import { AdminReplyNotifications } from "@/components/portal-messages/AdminReplyNotifications";
import {
  Avatar,
  IconDashboard,
  IconLock,
  IconLogout,
  IconMenu,
  IconShield,
  IconUsers,
  IconX,
  PageSkeleton,
} from "@/components/ui";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  match: (pathname: string) => boolean;
}

// Real portal menu per role — the same destinations as before the redesign,
// now in the floating top bar from the client sample instead of a sidebar.
function navFor(user: SessionUser | null): NavItem[] {
  // Old portal flow exactly: admin sees Dashboard + Users; a customer
  // sees Dashboard and reaches their record/documents from its cards.
  const isAdmin = (user?.Roles || []).includes("admin");
  const items: NavItem[] = [
    {
      href: "/dashboard",
      label: "Dashboard",
      icon: <IconDashboard className="h-5 w-5" />,
      match: (p) => p === "/dashboard",
    },
  ];
  if (isAdmin) {
    items.push({
      href: "/users",
      label: "Users",
      icon: <IconUsers className="h-5 w-5" />,
      match: (p) => p.startsWith("/users"),
    });
  }
  return items;
}

function roleLabel(user: SessionUser | null): string {
  const roles = user?.Roles || [];
  if (roles.includes("admin")) return "Administrator";
  if (roles.includes("customer")) return "Customer";
  const first = roles[0];
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : "Portal user";
}

export default function AppShell({
  children,
  hero,
  compactHero = false,
}: {
  children: React.ReactNode;
  /** Optional navy hero band content, under the top bar. */
  hero?: React.ReactNode;
  /** Smaller hero band for inner pages (existing page title only). */
  compactHero?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  // Menu is open only for the path it was opened on, so navigating
  // closes it without an effect syncing state to the route.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    let cancelled = false;
    // Through apiFetch so an expired access token refreshes transparently
    // (Phase 3D) instead of bouncing a still-valid session to /login.
    apiFetch<SessionUser>("/auth/me")
      .then((me) => {
        if (!cancelled) {
          setUser(me);
          setReady(true);
        }
      })
      .catch(() => {
        clearSession();
        router.replace("/login");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuPath(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const signOut = () => {
    // Revoke the refresh-token family server-side (Phase 3D), then clear
    // locally either way — sign-out must never wait on the network.
    void logoutSession();
    clearSession();
    router.replace("/login");
  };

  const isAdmin = (user?.Roles || []).includes("admin");
  const nav = navFor(user);

  return (
    <PortalMessagesProvider user={ready ? user : null}>
    <div className="flex min-h-dvh flex-col bg-canvas">
      {/* Navy band: floating white top bar, plus the dashboard hero. */}
      <div className="relative overflow-hidden bg-navy-950">
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(150deg, #132c4a 0%, #0a1c31 55%, #061222 100%), radial-gradient(720px 420px at 88% -20%, rgb(199 156 61 / 0.18), transparent 65%)",
          }}
        />
        <CornerMotif className="pointer-events-none absolute -top-24 -right-28 h-[460px] w-[460px] opacity-60" />
        <CornerMotif className="pointer-events-none absolute -bottom-56 -left-40 h-[420px] w-[420px] rotate-180 opacity-35" />

        <div className="relative mx-auto w-full max-w-[1400px] px-4 pt-4 sm:px-6 sm:pt-5 lg:px-10">
          <header className="relative overflow-hidden rounded-2xl bg-white shadow-lift ring-1 ring-navy-950/5">
            <div className="flex min-h-[72px] items-stretch gap-3 px-4 sm:gap-4 sm:px-6">
              <Link
                href="/dashboard"
                className="flex shrink-0 items-center gap-3 py-2"
                aria-label="Cranfield Commonwealth Trust Limited — dashboard"
              >
                <BrandMark className="h-11 w-11 text-navy-800" />
                <span className="text-[11px] leading-[1.25] font-extrabold tracking-[0.08em] text-navy-950 uppercase sm:text-[12.5px]">
                  Cranfield
                  <br />
                  Commonwealth
                  <br />
                  Trust Limited
                </span>
              </Link>

              <span aria-hidden="true" className="my-4 hidden w-px bg-slate-200 lg:block" />

              <nav aria-label="Portal" className="hidden items-stretch lg:flex">
                {nav.map((item) => {
                  const active = item.match(pathname);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex items-center px-3 text-sm whitespace-nowrap transition-colors xl:px-3.5",
                        active
                          ? "font-bold text-navy-950"
                          : "font-semibold text-slate-500 hover:text-navy-900",
                      )}
                    >
                      {item.label}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute right-3 bottom-0 left-3 h-[3px] rounded-t-full bg-gradient-to-r from-logo-blue-600 to-gold-400 xl:right-3.5 xl:left-3.5"
                        />
                      )}
                    </Link>
                  );
                })}
              </nav>

              <div className="ml-auto flex items-center gap-2.5 sm:gap-4">
                {ready && !isAdmin && <PortalMessageBadge />}
                {ready && isAdmin && <AdminReplyNotifications />}
                <div className="hidden items-center gap-3 md:flex">
                  <Avatar name={user?.DisplayName} email={user?.Email} />
                  <div className="min-w-0 leading-tight">
                    <p className="max-w-44 truncate text-sm font-bold text-navy-950">
                      {user?.DisplayName || "Portal user"}
                    </p>
                    <p className="max-w-44 truncate text-xs text-slate-500">{roleLabel(user)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  className="hidden min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-logo-blue-300 bg-logo-blue-50 px-4 text-sm font-semibold whitespace-nowrap text-navy-900 transition-colors hover:bg-logo-blue-100 sm:inline-flex"
                >
                  <IconLock className="h-4 w-4 text-logo-blue-700" />
                  Logout
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  aria-label="Logout"
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-logo-blue-300 bg-logo-blue-50 text-logo-blue-900 transition-colors hover:bg-logo-blue-100 sm:hidden"
                >
                  <IconLogout className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label={menuOpen ? "Close menu" : "Open menu"}
                  aria-expanded={menuOpen}
                  onClick={() => setMenuPath(menuOpen ? null : pathname)}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-navy-800 transition-colors hover:border-navy-300 lg:hidden"
                >
                  {menuOpen ? <IconX className="h-5 w-5" /> : <IconMenu className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {/* Mobile / tablet menu, inside the floating bar. */}
            {menuOpen && (
              <nav aria-label="Portal" className="animate-fade-in border-t border-slate-100 px-3 py-3 lg:hidden">
                <div className="flex items-center gap-3 px-2 pt-1 pb-3 md:hidden">
                  <Avatar name={user?.DisplayName} email={user?.Email} />
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-sm font-bold text-navy-950">
                      {user?.DisplayName || "Portal user"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {roleLabel(user)}
                      {user?.Email ? ` · ${user.Email}` : ""}
                    </p>
                  </div>
                </div>
                <ul className="space-y-1">
                  {nav.map((item) => {
                    const active = item.match(pathname);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors",
                            active
                              ? "bg-navy-50 text-navy-950 shadow-[inset_3px_0_0_var(--color-logo-blue-600)]"
                              : "text-slate-600 hover:bg-navy-50 hover:text-navy-900",
                          )}
                        >
                          <span className={active ? "text-logo-blue-600" : "text-navy-400"}>{item.icon}</span>
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            )}

            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-logo-blue-600 via-logo-blue-400 to-gold-400"
            />
          </header>

          {hero ? (
            <div className={compactHero ? "pt-8 pb-9 sm:pt-10 sm:pb-11" : "pt-10 pb-12 sm:pt-14 sm:pb-16"}>
              {compactHero && !ready ? (
                <div aria-hidden="true" className="min-h-[118px] sm:min-h-[104px]" />
              ) : (
                hero
              )}
            </div>
          ) : (
            <div className="pb-5" aria-hidden="true" />
          )}
        </div>
      </div>

      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {ready ? (
          <div key={pathname} className="animate-fade-up">
            {children}
          </div>
        ) : (
          <PageSkeleton />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white/70">
        <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-10">
          <p>
            © {new Date().getFullYear()} Cranfield Commonwealth Trust Limited. All rights
            reserved.
          </p>
          <p className="flex items-center gap-1.5 font-semibold text-navy-800">
            <IconShield className="h-3.5 w-3.5 text-logo-blue-600" />
            Secure portal session · {isAdmin ? "Administrator portal" : "Customer portal"}
          </p>
        </div>
      </footer>
    </div>
    </PortalMessagesProvider>
  );
}
