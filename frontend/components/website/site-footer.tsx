import Image from "next/image";
import Link from "next/link";
import { GROUPS, pageHref, pagesInGroup, SITE } from "@/lib/website-content";

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-navy-950 text-navy-100">
      <div aria-hidden="true" className="animate-gradient-x h-[3px] bg-gradient-to-r from-gold-400 via-cyan-400 to-gold-500 bg-[length:200%_auto]" />
      <div aria-hidden="true" className="animate-aurora pointer-events-none absolute -top-32 right-[-6%] h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgb(103_232_249/0.22),transparent_65%)] blur-2xl" />
      <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
        <div>
          <span className="inline-block rounded-lg bg-white px-3 py-2">
            <Image
              src="/website/cctl-logo-whitebg.png"
              alt={SITE.name}
              width={966}
              height={258}
              className="h-11 w-auto"
            />
          </span>
          <p className="mt-6 max-w-md leading-relaxed text-navy-200">
            {SITE.footerBlurb}
          </p>
          <p className="mt-5 text-sm font-semibold tracking-wide text-gold-300">
            {SITE.incorporated}
          </p>
        </div>

        <nav aria-label="Explore">
          <h2 className="font-display text-lg font-bold text-white">Explore</h2>
          <ul className="mt-4 space-y-2.5">
            <li>
              <Link href="/" className="hover:text-gold-300">Home</Link>
            </li>
            <li>
              <Link href="/overview" className="hover:text-gold-300">Overview</Link>
            </li>
            {GROUPS.map((group) => (
              <li key={group.key}>
                <Link href={group.href} className="hover:text-gold-300">
                  {group.title}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/contact" className="hover:text-gold-300">Contact</Link>
            </li>
            <li>
              <Link href="/login" className="font-bold text-gold-300 hover:text-gold-200">
                Customer Login
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Services and finance">
          <h2 className="font-display text-lg font-bold text-white">
            Services &amp; Finance
          </h2>
          <ul className="mt-4 space-y-2.5">
            {[...pagesInGroup("services"), ...pagesInGroup("finance")].map(
              (page) => (
                <li key={`${page.group}-${page.slug}`}>
                  <Link href={pageHref(page)} className="hover:text-gold-300">
                    {page.navLabel}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>

        <div>
          <h2 className="font-display text-lg font-bold text-white">Contact</h2>
          <h3 className="mt-4 text-xs font-bold tracking-[0.18em] text-gold-300 uppercase">
            Address
          </h3>
          <p className="mt-1.5 leading-relaxed text-navy-200">{SITE.address}</p>
          <h3 className="mt-5 text-xs font-bold tracking-[0.18em] text-gold-300 uppercase">
            Mail Us
          </h3>
          <p className="mt-1.5">
            <a
              href={`mailto:${SITE.email}`}
              className="break-all text-navy-100 underline decoration-gold-500/60 underline-offset-4 hover:text-gold-300"
            >
              {SITE.email}
            </a>
          </p>
          <h3 className="mt-5 text-xs font-bold tracking-[0.18em] text-gold-300 uppercase">
            Phone number
          </h3>
          <p className="mt-1.5">
            <a href={`tel:${SITE.phone.replace(/[^+\d]/g, "")}`} className="hover:text-gold-300">
              {SITE.phone}
            </a>
          </p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-sm text-navy-300 sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} {SITE.name}
          </p>
          <p>{SITE.incorporated}</p>
        </div>
      </div>
    </footer>
  );
}
