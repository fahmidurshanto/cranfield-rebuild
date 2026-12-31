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
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const on = () => setScrolled(window.scrollY > 24); on(); window.addEventListener("scroll", on, { passive: true }); return () => window.removeEventListener("scroll", on); }, []);
  const solid = true; // Phase 3: all website heroes are light ivory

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
      "relative rounded-md px-3 py-2 text-[15px] font-semibold whitespace-nowrap transition-colors after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:bg-gradient-to-r after:from-champagne-400 after:to-champagne-300 after:transition-transform after:duration-300 hover:after:scale-x-100",
      active
        ? solid ? "text-gold-700" : "text-champagne-300"
        : solid ? "text-navy-900 hover:text-navy-950" : "text-white/90 hover:text-white",
    );

  return (
    <>
    <header className={cn("fixed inset-x-0 top-0 z-50 transition-all duration-500", solid ? cn("border-b border-ivory-deep bg-ivory/90 backdrop-blur-xl", scrolled ? "shadow-[0_12px_40px_-16px_rgb(11_26_43/0.45)]" : "shadow-[0_4px_20px_-12px_rgb(11_26_43/0.25)]") : "border-b border-white/10 bg-gradient-to-b from-navy-950/60 to-transparent")}>
      <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label={`${SITE.name} — home`}
          className="flex shrink-0 items-center rounded-md"
        >
          <Image
            src={solid ? "/website/cctl-logo-whitebg.png" : "/website/cctl-logo-darkbg.png"}
            alt={SITE.name}
            width={966}
            height={258}
            priority
            className={cn("w-auto transition-all duration-500", solid ? "h-11 sm:h-12" : "h-12 sm:h-14")}
          />
        </Link>

        <div className="ml-auto hidden items-center xl:flex">
          <Link
            href="/login"
            className={cn("rounded-full px-5 py-2.5 text-[15px] font-bold whitespace-nowrap transition-all hover:-translate-y-0.5 hover:shadow-lift", solid ? "bg-navy-900 text-white hover:bg-navy-800" : "btn-gold text-navy-950")}
          >
            Customer Login
          </Link>
        </div>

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
            className={cn("flex h-11 w-11 items-center justify-center rounded-lg", solid ? "text-navy-950 hover:bg-ivory-deep" : "text-white hover:bg-white/10")}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className={cn("h-6 w-6 transition-transform duration-300", mobileOpen && "rotate-90")}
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
        <div className="absolute inset-x-0 top-full z-40 h-[calc(100dvh-72px)] overflow-y-auto bg-ivory xl:hidden">
          <nav aria-label="Mobile" className="animate-fade-in px-4 pt-2 pb-10 sm:px-6">
            <Link
              href="/"
              className="mobile-menu-item block border-b border-ivory-deep py-3.5 text-lg font-bold text-navy-950"
            >
              Home
            </Link>
            <Link
              href="/overview"
              style={{ animationDelay: "60ms" }}
              className="mobile-menu-item block border-b border-ivory-deep py-3.5 text-lg font-bold text-navy-950"
            >
              Overview
            </Link>
            {GROUPS.map((group, groupIndex) => {
              const open = mobileGroup === group.key;
              return (
                <div key={group.key} style={{ animationDelay: `${120 + groupIndex * 60}ms` }} className="mobile-menu-item border-b border-ivory-deep">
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
                    <ul className="accordion-panel pb-3 pl-3">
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
              style={{ animationDelay: `${120 + GROUPS.length * 60}ms` }}
              className="mobile-menu-item block border-b border-ivory-deep py-3.5 text-lg font-bold text-navy-950"
            >
              Contact
            </Link>
            <Link
              href="/login"
              style={{ animationDelay: `${180 + GROUPS.length * 60}ms` }}
              className="mobile-menu-item mt-6 block rounded-full bg-navy-900 px-5 py-3.5 text-center text-base font-bold text-white"
            >
              Customer Login
            </Link>
          </nav>
        </div>
      )}
    </header>
      {/* Hybrid navbar (desktop only): floating bottom pill with main nav.
          Below xl the top header + hamburger above stays exactly as before. */}
      <nav
        aria-label="Primary"
        className="fixed bottom-5 left-1/2 z-50 hidden w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-0.5 rounded-full border border-ivory-deep bg-ivory/85 px-3 py-2 shadow-[0_20px_50px_-16px_rgb(11_26_43/0.45)] backdrop-blur-xl xl:flex"
      >
        <Link
          href="/"
          aria-label={`${SITE.name} — home`}
          className="flex shrink-0 items-center rounded-full py-0.5 pr-1 pl-2 transition-transform hover:-translate-y-0.5"
        >
          <Image
            src="/website/cctl-logo-whitebg.png"
            alt={SITE.name}
            width={966}
            height={258}
            className="h-9 w-auto"
          />
        </Link>
        <span aria-hidden="true" className="mx-1.5 h-7 w-px shrink-0 bg-ivory-deep" />
        <Link href="/" className={linkCls(pathname === "/")}>
          Home
        </Link>
        <Link href="/overview" className={linkCls(pathname === "/overview")}>
          Overview
        </Link>
        {GROUPS.map((group, groupIndex) => {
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
                <div className={cn("absolute bottom-full min-w-72 pb-3", groupIndex === GROUPS.length - 1 ? "right-0" : "left-0")}>
                  <ul className="animate-scale-in origin-bottom overflow-hidden rounded-2xl border border-navy-100 bg-white/95 py-2 shadow-lift backdrop-blur">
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
      </nav>
    </>
  );
}
