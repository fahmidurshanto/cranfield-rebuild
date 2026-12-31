import Image from "next/image";
import Link from "next/link";
import type {
  WebsiteGroup,
  WebsitePage,
  WebsiteSection,
} from "@/lib/website-content";
import { pageHref, pagesInGroup } from "@/lib/website-content";
import { cn } from "@/lib/cn";
import { Reveal } from "@/components/website/reveal";

export function Container({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto max-w-7xl px-4 sm:px-6 lg:px-8", className)}>
      {children}
    </div>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-xs font-bold tracking-[0.24em] text-champagne-500 uppercase">
      <span aria-hidden="true" className="h-px w-10 bg-champagne-400" />
      {children}
    </p>
  );
}

/**
 * Inner-page hero (Phase 3): light ivory editorial, breadcrumb, oversized
 * serif title, existing lead copy, framed image panel. Content unchanged.
 */
export function PageHero({
  kicker,
  title,
  lead,
  image,
  imageAlt,
  crumbs,
}: {
  kicker: string;
  title: string;
  lead: string;
  image: string;
  imageAlt: string;
  crumbs: { label: string; href?: string }[];
}) {
  return (
    <section className="relative overflow-hidden bg-ivory">
      <div
        aria-hidden="true"
        className="animate-aurora absolute -top-32 right-[-6%] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgb(212_179_106/0.35),transparent_65%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="animate-aurora absolute bottom-[-45%] left-[-4%] h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgb(103_232_249/0.22),transparent_65%)] blur-2xl [animation-delay:-5s]"
      />
      <Container className="relative pt-32 pb-14 sm:pt-36 lg:pt-40 lg:pb-20">
        <nav aria-label="Breadcrumb" className="animate-fade-up">
          <ol className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-500">
            {crumbs.map((crumb, i) => (
              <li key={crumb.label} className="flex items-center gap-2">
                {i > 0 && (
                  <span aria-hidden="true" className="text-champagne-500">
                    /
                  </span>
                )}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-champagne-500">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-ink">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <div className="mt-10 grid items-end gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div>
            <Eyebrow>{kicker}</Eyebrow>
            <h1 className="mt-4 font-display text-4xl leading-[1.1] font-bold text-balance text-ink sm:text-5xl lg:text-[3.4rem]">
              {title}
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-[1.8] text-slate-600">
              {lead}
            </p>
            <span
              aria-hidden="true"
              className="mt-8 block h-px w-28 bg-gradient-to-r from-champagne-500 via-champagne-300 to-transparent"
            />
          </div>
          <Reveal>
            <div className="relative">
              <span
                aria-hidden="true"
                className="absolute -inset-0 translate-x-3 translate-y-3 rounded-[28px] border border-champagne-400/60"
              />
              <div className="relative aspect-[16/10] overflow-hidden rounded-[28px] shadow-lift">
                <Image
                  src={image}
                  alt={imageAlt}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="animate-kenburns object-cover"
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-ink/35 via-transparent to-transparent"
                />
              </div>
            </div>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}

export function Sections({ sections }: { sections: WebsiteSection[] }) {
  return (
    <div>
      {sections.map((section, i) => (
        <Reveal key={i}>
          <section
            className={cn(
              "border-t border-champagne-400/40 py-10 first:border-t-0 first:pt-0",
            )}
          >
            <div className="flex items-baseline gap-4">
              <span
                aria-hidden="true"
                className="font-display text-sm font-bold text-champagne-500"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              {section.heading && (
                <h2 className="font-display text-2xl leading-snug font-bold text-balance text-ink sm:text-[1.7rem]">
                  {section.heading}
                </h2>
              )}
            </div>
            <div className="sm:pl-10">
              {section.paragraphs?.map((paragraph, j) => (
                <p
                  key={j}
                  className={cn(
                    "leading-[1.8] text-slate-600",
                    section.heading || j > 0 ? "mt-4" : "mt-2",
                  )}
                >
                  {paragraph}
                </p>
              ))}
              {section.bullets && (
                <ul className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                  {section.bullets.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex gap-3 border-b border-ivory-deep pb-3 leading-relaxed text-slate-700"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-champagne-400/25 text-[11px] font-bold text-champagne-500"
                      >
                        ✓
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </Reveal>
      ))}
    </div>
  );
}

/** Related/index pages as numbered editorial rows (Phase 3), not cards. */
export function PageCard({
  page,
  index = 0,
}: {
  page: WebsitePage;
  index?: number;
}) {
  return (
    <Link
      href={pageHref(page)}
      className="group grid items-center gap-5 border-t border-champagne-400/40 py-6 transition-colors duration-500 hover:bg-ink sm:grid-cols-[64px_180px_1fr_auto] sm:gap-8 sm:px-4"
    >
      <span
        aria-hidden="true"
        className="font-display text-2xl font-bold text-champagne-500"
      >
        {String(index + 1).padStart(2, "0")}
      </span>
      <span className="relative block aspect-[16/10] overflow-hidden rounded-2xl">
        <Image
          src={page.image}
          alt={page.imageAlt}
          fill
          sizes="(max-width: 640px) 100vw, 180px"
          className="object-cover transition-transform duration-[1200ms] group-hover:scale-110"
        />
      </span>
      <span>
        <span className="font-display text-[1.35rem] leading-snug font-bold text-ink transition-colors group-hover:text-ivory">
          {page.navLabel}
        </span>
        <span className="mt-1.5 line-clamp-2 text-[15px] leading-relaxed text-slate-600 transition-colors group-hover:text-ivory/75">
          {page.lead}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="hidden h-11 w-11 items-center justify-center rounded-full border border-champagne-400/70 text-champagne-500 transition-all duration-500 group-hover:translate-x-1 group-hover:bg-champagne-400 group-hover:text-ink sm:flex"
      >
        →
      </span>
    </Link>
  );
}

export function PageGrid({ pages }: { pages: WebsitePage[] }) {
  return (
    <ul className="border-b border-champagne-400/40">
      {pages.map((page, i) => (
        <li key={`${page.group}-${page.slug}`}>
          <Reveal delay={i * 60}>
            <PageCard page={page} index={i} />
          </Reveal>
        </li>
      ))}
    </ul>
  );
}

export function CtaBand() {
  return (
    <section className="relative overflow-hidden bg-ink">
      <div
        aria-hidden="true"
        className="animate-aurora absolute -top-24 left-[8%] h-[340px] w-[340px] rounded-full bg-[radial-gradient(circle,rgb(212_179_106/0.3),transparent_65%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-champagne-400 to-transparent"
      />
      <Container className="relative flex flex-col items-start gap-8 py-16 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl leading-tight font-bold text-balance text-ivory sm:text-[2.1rem]">
            We look forward to hearing from you!
          </h2>
          <p className="mt-3 text-[17px] leading-[1.8] text-ivory/75">
            Every solution we provide is tailored to your unique needs. Let us
            help turn your vision into reality.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/contact"
            className="btn-gold rounded-full px-7 py-3.5 font-bold text-ink"
          >
            Contact Us
          </Link>
          <Link
            href="/login"
            className="rounded-full border border-ivory/40 px-7 py-3.5 font-bold text-ivory backdrop-blur transition-all hover:-translate-y-0.5 hover:border-champagne-300 hover:bg-white/10"
          >
            Customer Login
          </Link>
        </div>
      </Container>
    </section>
  );
}

/** Full detail page for one old services/finance/shared-model page. */
export function DetailPage({
  page,
  group,
}: {
  page: WebsitePage;
  group: WebsiteGroup;
}) {
  const related = pagesInGroup(group.key).filter((p) => p.slug !== page.slug);
  return (
    <>
      <PageHero
        kicker={group.title}
        title={page.title}
        lead={page.lead}
        image={page.image}
        imageAlt={page.imageAlt}
        crumbs={[
          { label: "Home", href: "/" },
          { label: group.title, href: group.href },
          { label: page.navLabel },
        ]}
      />
      <section className="bg-ivory">
        <Container className="grid gap-14 pb-20 lg:grid-cols-[1fr_320px]">
          <article className="max-w-3xl text-[17px]">
            <Sections sections={page.sections} />
          </article>
          <aside
            aria-label={`More ${group.title}`}
            className="lg:sticky lg:top-28 lg:self-start"
          >
            <div className="rounded-[24px] border border-champagne-400/50 bg-ivory-deep/50 p-6">
              <h2 className="font-display text-lg font-bold text-ink">
                {group.title}
              </h2>
              <ul className="mt-4">
                {pagesInGroup(group.key).map((item, i) => (
                  <li key={item.slug}>
                    <Link
                      href={pageHref(item)}
                      aria-current={item.slug === page.slug ? "page" : undefined}
                      className={cn(
                        "flex items-baseline gap-3 border-b border-champagne-400/30 px-2 py-2.5 text-[15px] font-semibold transition-colors",
                        item.slug === page.slug
                          ? "text-champagne-500"
                          : "text-ink hover:text-champagne-500",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="font-display text-xs font-bold text-champagne-500"
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {item.navLabel}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href="/contact"
                className="btn-gold mt-6 block rounded-full px-5 py-3 text-center font-bold text-ink"
              >
                Send Your Message
              </Link>
            </div>
          </aside>
        </Container>
      </section>
      {related.length > 0 && (
        <section className="bg-ivory-deep/40">
          <Container className="py-16 lg:py-20">
            <Eyebrow>{group.title}</Eyebrow>
            <h2 className="mt-3 font-display text-3xl font-bold text-balance text-ink sm:text-[2.1rem]">
              Explore more
            </h2>
            <div className="mt-8">
              <PageGrid pages={related.slice(0, 3)} />
            </div>
          </Container>
        </section>
      )}
      <CtaBand />
    </>
  );
}

/** Group index (new grouping page; intro + rows are old copy only). */
export function GroupIndexPage({ group }: { group: WebsiteGroup }) {
  const pages = pagesInGroup(group.key);
  const first = pages[0];
  return (
    <>
      <PageHero
        kicker="Cranfield Commonwealth Trust Limited"
        title={group.title}
        lead={group.intro[0]}
        image={first.image}
        imageAlt={first.imageAlt}
        crumbs={[{ label: "Home", href: "/" }, { label: group.title }]}
      />
      <section className="bg-ivory">
        <Container className="pb-20">
          {group.intro[1] && (
            <p className="mb-6 max-w-3xl text-[17px] leading-[1.8] text-slate-600">
              {group.intro[1]}
            </p>
          )}
          <PageGrid pages={pages} />
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
