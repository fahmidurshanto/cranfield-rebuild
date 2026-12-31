import Image from "next/image";
import Link from "next/link";
import { GROUPS, pageHref, pagesInGroup, SITE } from "@/lib/website-content";

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-ink text-navy-100 xl:pb-24">
      <div aria-hidden="true" className="h-px bg-gradient-to-r from-transparent via-champagne-400 to-transparent" />
      <div aria-hidden="true" className="animate-aurora pointer-events-none absolute -top-32 right-[-6%] h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgb(212_179_106/0.22),transparent_65%)] blur-2xl" />
      <div className="relative mx-auto px-4 pt-20 sm:px-6 lg:px-8 max-w-7xl"><p aria-hidden="true" className="font-display text-4xl sm:text-5xl text-white/10 leading-[1.05]">Cranfield Commonwealth<br/>Trust Limited</p></div>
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
          <h2 className="text-xs font-bold tracking-[0.22em] text-champagne-300 uppercase">Explore</h2>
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
          <h2 className="text-xs font-bold tracking-[0.22em] text-champagne-300 uppercase">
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
          <h2 className="text-xs font-bold tracking-[0.22em] text-champagne-300 uppercase">Contact</h2>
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
              className="break-words text-navy-100 underline decoration-gold-500/60 underline-offset-4 hover:text-gold-300"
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
