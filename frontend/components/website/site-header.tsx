"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { GROUPS, pageHref, pagesInGroup, SITE } from "@/lib/website-content";
import { cn } from "@/lib/cn";

function Chevron({ open }: { open?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className={cn("h-4 w-4 transition-transform", open && "rotate-180")}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [mobileGroup, setMobileGroup] = useState<string | null>(null);

  // Close menus on navigation (React "adjust state during render" pattern).
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileOpen(false);
    setOpenGroup(null);
  }

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const linkCls = (active: boolean) =>
    cn(
      "relative rounded-md px-3 py-2 text-[15px] font-semibold whitespace-nowrap transition-colors after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:bg-gradient-to-r after:from-gold-500 after:to-cyan-500 after:transition-transform after:duration-300 hover:after:scale-x-100",
      active
        ? "text-gold-700"
        : "text-navy-900 hover:bg-navy-50 hover:text-navy-950",
    );

  return (
    <header className="sticky top-0 z-50 border-b border-navy-100 bg-white/90 shadow-[0_1px_12px_rgb(14_32_54/0.06)] backdrop-blur-xl">
      <div aria-hidden="true" className="animate-gradient-x h-[3px] bg-gradient-to-r from-gold-400 via-cyan-400 to-gold-500 bg-[length:200%_auto]" />
      <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label={`${SITE.name} — home`}
          className="flex shrink-0 items-center rounded-md"
        >
          <Image
            src="/website/cctl-logo-whitebg.png"
            alt={SITE.name}
            width={966}
            height={258}
            priority
            className="h-11 w-auto sm:h-12"
          />
        </Link>

        <nav aria-label="Primary" className="ml-auto hidden items-center gap-0.5 xl:flex">
          <Link href="/" className={linkCls(pathname === "/")}>
            Home
          </Link>
          <Link href="/overview" className={linkCls(pathname === "/overview")}>
            Overview
          </Link>
          {GROUPS.map((group) => {
            const active = pathname.startsWith(group.href);
            const open = openGroup === group.key;
            return (
              <div
                key={group.key}
                className="relative"
                onMouseEnter={() => setOpenGroup(group.key)}
                onMouseLeave={() => setOpenGroup(null)}
              >
                <button
                  type="button"
                  aria-expanded={open}
                  aria-haspopup="true"
                  onClick={() => setOpenGroup(open ? null : group.key)}
                  className={cn(linkCls(active), "flex items-center gap-1")}
                >
                  {group.title}
                  <Chevron open={open} />
                </button>
                {open && (
                  <div className="absolute top-full left-0 min-w-72 pt-2">
                    <ul className="animate-scale-in overflow-hidden rounded-2xl border border-navy-100 bg-white/95 py-2 shadow-lift backdrop-blur">
                      <li>
                        <Link
                          href={group.href}
                          className="block px-5 py-2.5 text-[15px] font-bold text-navy-950 hover:bg-navy-50"
                        >
                          All {group.title}
                        </Link>
                      </li>
                      {pagesInGroup(group.key).map((page) => (
                        <li key={page.slug}>
                          <Link
                            href={pageHref(page)}
                            className={cn(
                              "block px-5 py-2.5 text-[15px] hover:bg-navy-50",
                              pathname === pageHref(page)
                                ? "font-bold text-gold-700"
                                : "text-slate-700",
                            )}
                          >
                            {page.navLabel}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
          <Link href="/contact" className={linkCls(pathname === "/contact")}>
            Contact
          </Link>
          <Link
            href="/login"
            className="ml-3 rounded-full bg-gradient-to-r from-navy-900 via-navy-700 to-cyan-800 bg-[length:200%_auto] px-5 py-2.5 text-[15px] font-bold whitespace-nowrap text-white transition-all hover:-translate-y-0.5 hover:bg-right hover:shadow-lift"
          >
            Customer Login
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-2 xl:hidden">
          <Link
            href="/login"
            className="hidden rounded-full bg-navy-900 px-4 py-2 text-sm font-bold text-white sm:block"
          >
            Customer Login
          </Link>
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((v) => !v)}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-navy-950 hover:bg-navy-50"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              {mobileOpen ? (
                <path d="M6 6l12 12M18 6L6 18" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="absolute inset-x-0 top-full z-40 h-[calc(100dvh-72px)] overflow-y-auto bg-white xl:hidden">
          <nav aria-label="Mobile" className="animate-fade-in px-4 pt-2 pb-10 sm:px-6">
            <Link
              href="/"
              className="block border-b border-navy-50 py-3.5 text-lg font-bold text-navy-950"
            >
              Home
            </Link>
            <Link
              href="/overview"
              className="block border-b border-navy-50 py-3.5 text-lg font-bold text-navy-950"
            >
              Overview
            </Link>
            {GROUPS.map((group) => {
              const open = mobileGroup === group.key;
              return (
                <div key={group.key} className="border-b border-navy-50">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setMobileGroup(open ? null : group.key)}
                    className="flex w-full items-center justify-between py-3.5 text-left text-lg font-bold text-navy-950"
                  >
                    {group.title}
                    <Chevron open={open} />
                  </button>
                  {open && (
                    <ul className="pb-3 pl-3">
                      <li>
                        <Link
                          href={group.href}
                          className="block py-2 font-bold text-gold-700"
                        >
                          All {group.title}
                        </Link>
                      </li>
                      {pagesInGroup(group.key).map((page) => (
                        <li key={page.slug}>
                          <Link
                            href={pageHref(page)}
                            className="block py-2 text-slate-700"
                          >
                            {page.navLabel}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
            <Link
              href="/contact"
              className="block border-b border-navy-50 py-3.5 text-lg font-bold text-navy-950"
            >
              Contact
            </Link>
            <Link
              href="/login"
              className="mt-6 block rounded-full bg-navy-900 px-5 py-3.5 text-center text-base font-bold text-white"
            >
              Customer Login
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
