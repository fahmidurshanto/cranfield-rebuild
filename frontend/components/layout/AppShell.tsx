"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { clearSession, getToken, type SessionUser } from "@/lib/auth";
import { apiFetch, logoutSession } from "@/lib/api";
import { BrandLockup } from "@/components/brand";
import {
  Avatar,
  IconDashboard,
  IconFolder,
  IconHistory,
  IconLogout,
  IconMenu,
  IconShield,
  IconUser,
  IconUsers,
  IconX,
  PageSkeleton,
  RoleBadges,
} from "@/components/ui";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  match: (pathname: string) => boolean;
}

function navFor(user: SessionUser | null): NavItem[] {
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
      label: "Customers",
      icon: <IconUsers className="h-5 w-5" />,
      match: (p) => p.startsWith("/users"),
    });
  } else if (user?.id) {
    items.push({
      href: `/users/${user.id}`,
      label: "My profile",
      icon: <IconUser className="h-5 w-5" />,
      match: (p) => p.startsWith("/users"),
    });
  }
  items.push({
    href: "/documents",
    label: "Documents",
    icon: <IconFolder className="h-5 w-5" />,
    match: (p) => p.startsWith("/documents"),
  });
  if (isAdmin) {
    items.push({
      href: "/login-logs",
      label: "Login logs",
      icon: <IconHistory className="h-5 w-5" />,
      match: (p) => p.startsWith("/login-logs"),
    });
  }
  return items;
}

function SidebarContent({
  user,
  pathname,
  onNavigate,
  onSignOut,
}: {
  user: SessionUser | null;
  pathname: string;
  onNavigate?: () => void;
  onSignOut: () => void;
}) {
  const isAdmin = (user?.Roles || []).includes("admin");
  return (
    <div className="flex h-full flex-col">
      <div className="px-6 pt-7 pb-6">
        <BrandLockup />
        <p className="mt-4 flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-navy-300 uppercase">
          <IconShield className="h-3.5 w-3.5 text-gold-400" />
          {isAdmin ? "Administrator portal" : "Customer portal"}
        </p>
      </div>

      <nav aria-label="Portal" className="flex-1 space-y-1.5 overflow-y-auto px-4">
        <p className="px-3 pt-1 pb-2 text-[10px] font-bold tracking-[0.22em] text-navy-400 uppercase">
          Menu
        </p>
        {navFor(user).map((item) => {
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-all duration-200",
                active
                  ? "bg-white/10 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]"
                  : "text-navy-200 hover:bg-white/5 hover:text-white",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-1/2 -left-4 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gold-400 transition-all duration-300",
                  active ? "opacity-100" : "scale-y-0 opacity-0 group-hover:scale-y-50 group-hover:opacity-40",
                )}
              />
              <span className={cn("transition-colors", active ? "text-gold-300" : "text-navy-300 group-hover:text-gold-300")}>
                {item.icon}
              </span>
              {item.label}
              {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-gold-400" aria-hidden="true" />}
            </Link>
          );
        })}
      </nav>

      <div className="p-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center gap-3">
            <Avatar name={user?.DisplayName} email={user?.Email} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-white">{user?.DisplayName || "Portal user"}</p>
              <p className="truncate text-xs text-navy-300">{user?.Email}</p>
            </div>
          </div>
          <div className="mt-3">
            <RoleBadges roles={user?.Roles} />
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="mt-4 flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 text-sm font-semibold text-navy-100 transition-all duration-200 hover:border-gold-400/50 hover:bg-white/5 hover:text-white"
          >
            <IconLogout className="h-4.5 w-4.5" />
            Sign out
          </button>
        </div>
        <p className="px-2 pt-3 text-center text-[11px] text-navy-400">
          Your records, protected as before.
        </p>
      </div>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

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
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const signOut = () => {
    // Revoke the refresh-token family server-side (Phase 3D), then clear
    // locally either way — sign-out must never wait on the network.
    void logoutSession();
    clearSession();
    router.replace("/login");
  };

  const section =
    navFor(user).find((item) => item.match(pathname))?.label || "Portal";

  return (
    <div className="min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 bg-gradient-to-b from-navy-900 via-navy-950 to-navy-950 lg:block">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "radial-gradient(420px 240px at 20% -5%, rgb(199 156 61 / 0.22), transparent 65%), radial-gradient(360px 300px at 110% 110%, rgb(55 93 136 / 0.35), transparent 65%)",
          }}
        />
        <div className="relative h-full">
          <SidebarContent user={user} pathname={pathname} onSignOut={signOut} />
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 animate-fade-in cursor-pointer bg-navy-950/55 backdrop-blur-[2px]"
          />
          <aside className="absolute inset-y-0 left-0 w-[84vw] max-w-80 animate-drawer-in bg-gradient-to-b from-navy-900 to-navy-950 shadow-modal">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 right-4 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-navy-200 transition-colors hover:bg-white/10 hover:text-white"
            >
              <IconX className="h-5 w-5" />
            </button>
            <SidebarContent
              user={user}
              pathname={pathname}
              onNavigate={() => setDrawerOpen(false)}
              onSignOut={signOut}
            />
          </aside>
        </div>
      )}

      <div className="lg:pl-72">
        {/* Topbar */}
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-canvas/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6 lg:px-10">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setDrawerOpen(true)}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-navy-800 shadow-sm transition-colors hover:border-navy-300 lg:hidden"
            >
              <IconMenu className="h-5 w-5" />
            </button>
            <span className="lg:hidden">
              <BrandLockup dark compact />
            </span>
            <p className="hidden items-center gap-2 text-sm text-slate-500 lg:flex">
              <span className="font-semibold text-navy-900">Cranfield Portal</span>
              <span aria-hidden="true" className="text-gold-500">/</span>
              <span>{section}</span>
            </p>
            <div className="ml-auto flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="max-w-44 truncate text-sm leading-tight font-bold text-navy-950">
                  {user?.DisplayName || " "}
                </p>
                <p className="max-w-44 truncate text-xs leading-tight text-slate-500">{user?.Email}</p>
              </div>
              <Avatar name={user?.DisplayName} email={user?.Email} />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          {ready ? (
            <div key={pathname} className="animate-fade-up">
              {children}
            </div>
          ) : (
            <PageSkeleton />
          )}
          <footer className="mt-12 border-t border-slate-200 pt-5 pb-2 text-center text-xs text-slate-400">
            Cranfield Commonwealth Trust · Secure customer portal
          </footer>
        </main>
      </div>
    </div>
  );
}
