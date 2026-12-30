import Image from "next/image";
import Link from "next/link";
import type {
  WebsiteGroup,
  WebsitePage,
  WebsiteSection,
} from "@/lib/website-content";
import { pageHref, pagesInGroup } from "@/lib/website-content";
import { cn } from "@/lib/cn";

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
    <p className="flex items-center gap-3 text-xs font-bold tracking-[0.22em] text-gold-700 uppercase">
      <span aria-hidden="true" className="h-px w-10 bg-gold-500" />
      {children}
    </p>
  );
}

/** Inner-page hero: breadcrumb, serif title, old lead copy, old photo. */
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
    <section className="relative overflow-hidden bg-navy-950">
      <Image
        src={image}
        alt={imageAlt}
        fill
        priority
        sizes="100vw"
        className="animate-kenburns object-cover opacity-50"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-950/75 to-navy-950/25"
      />
      <div aria-hidden="true" className="animate-aurora absolute -top-24 right-[-8%] h-[380px] w-[380px] rounded-full bg-[radial-gradient(circle,rgb(103_232_249/0.32),transparent_65%)] blur-2xl" />
      <div aria-hidden="true" className="animate-aurora absolute bottom-[-50%] left-[25%] h-[340px] w-[340px] rounded-full bg-[radial-gradient(circle,rgb(199_156_61/0.38),transparent_65%)] blur-2xl [animation-delay:-5s]" />
      <Container className="relative pt-36 pb-16 sm:pt-40 sm:pb-20 lg:pt-44 lg:pb-24">
        <nav aria-label="Breadcrumb" className="animate-fade-up">
          <ol className="flex flex-wrap items-center gap-2 text-sm font-semibold text-navy-200">
            {crumbs.map((crumb, i) => (
              <li key={crumb.label} className="flex items-center gap-2">
                {i > 0 && <span aria-hidden="true" className="text-gold-400">/</span>}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-gold-300">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-gold-300">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <p className="mt-8 text-xs font-bold tracking-[0.24em] text-gold-300 uppercase">
          {kicker}
        </p>
        <h1 className="text-vibrant animate-fade-up mt-3 max-w-3xl font-display text-4xl leading-tight font-bold sm:text-5xl">
          {title}
        </h1>
        <p className="animate-fade-up mt-5 max-w-3xl text-lg leading-relaxed text-navy-100">
          {lead}
        </p>
      </Container>
    </section>
  );
}

export function Sections({ sections }: { sections: WebsiteSection[] }) {
  return (
    <div className="space-y-10">
      {sections.map((section, i) => (
        <section key={i}>
          {section.heading && (
            <h2 className="font-display text-2xl leading-snug font-bold text-navy-950 sm:text-[28px]">
              {section.heading}
            </h2>
          )}
          {section.paragraphs?.map((paragraph, j) => (
            <p
              key={j}
              className={cn(
                "leading-[1.85] text-slate-700",
                section.heading || j > 0 ? "mt-4" : "",
              )}
            >
              {paragraph}
            </p>
          ))}
          {section.bullets && (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {section.bullets.map((bullet) => (
                <li
                  key={bullet}
                  className="flex gap-3 rounded-xl border border-navy-100 bg-white px-4 py-3.5 leading-relaxed text-slate-700 shadow-card transition-all duration-500 hover:-translate-y-0.5 hover:border-gold-400/70 hover:shadow-lift"
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 h-2 w-2 shrink-0 rotate-45 bg-gold-500"
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

export function PageCard({ page }: { page: WebsitePage }) {
  return (
    <Link
      href={pageHref(page)}
      className="card-shine group flex h-full flex-col overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-card transition-all duration-500 hover:-translate-y-2 hover:border-gold-400/70 hover:shadow-lift"
    >
      <span className="relative block aspect-[16/9] overflow-hidden">
        <Image
          src={page.image}
          alt={page.imageAlt}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition-transform duration-[1200ms] group-hover:scale-110"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-navy-950/55 via-transparent to-cyan-500/10 opacity-80 transition-opacity group-hover:opacity-100"
        />
      </span>
      <span className="flex flex-1 flex-col p-6">
        <span className="font-display text-xl leading-snug font-bold text-navy-950 group-hover:text-navy-700">
          {page.navLabel}
        </span>
        <span className="mt-2.5 line-clamp-3 leading-relaxed text-slate-600">
          {page.lead}
        </span>
        <span className="mt-auto pt-5 text-sm font-bold tracking-wide text-gold-700 uppercase">
          Read more
          <span aria-hidden="true" className="ml-1.5 transition-transform group-hover:ml-2.5">
            →
          </span>
        </span>
      </span>
    </Link>
  );
}

export function PageGrid({ pages }: { pages: WebsitePage[] }) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {pages.map((page) => (
        <li key={`${page.group}-${page.slug}`}>
          <PageCard page={page} />
        </li>
      ))}
    </ul>
  );
}

export function CtaBand() {
  return (
    <section className="animate-gradient-x relative overflow-hidden bg-gradient-to-r from-navy-950 via-navy-800 to-cyan-950 bg-[length:200%_auto]">
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(560px 300px at 12% -20%, rgb(199 156 61 / 0.32), transparent 65%), radial-gradient(520px 320px at 105% 120%, rgb(55 93 136 / 0.55), transparent 65%)",
        }}
      />
      <Container className="relative flex flex-col items-start gap-8 py-14 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl leading-tight font-bold text-white sm:text-4xl">
            We look forward to hearing from you!
          </h2>
          <p className="mt-3 text-lg leading-relaxed text-navy-100">
            Every solution we provide is tailored to your unique needs. Let us
            help turn your vision into reality.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/contact"
            className="btn-vibrant rounded-full px-7 py-3.5 font-bold text-navy-950"
          >
            Contact Us
          </Link>
          <Link
            href="/login"
            className="rounded-full border border-white/40 bg-white/5 px-7 py-3.5 font-bold text-white backdrop-blur transition-all hover:-translate-y-0.5 hover:border-cyan-300/70 hover:bg-white/15"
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
      <section className="bg-white">
        <Container className="grid gap-14 py-16 lg:grid-cols-[1fr_320px] lg:py-20">
          <article className="max-w-3xl text-[17px]">
            <Sections sections={page.sections} />
          </article>
          <aside aria-label={`More ${group.title}`} className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-6">
              <h2 className="font-display text-lg font-bold text-navy-950">
                {group.title}
              </h2>
              <ul className="mt-4 space-y-1">
                {pagesInGroup(group.key).map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={pageHref(item)}
                      aria-current={item.slug === page.slug ? "page" : undefined}
                      className={cn(
                        "block rounded-lg px-3 py-2 text-[15px] font-semibold",
                        item.slug === page.slug
                          ? "bg-navy-900 text-white"
                          : "text-navy-900 hover:bg-white",
                      )}
                    >
                      {item.navLabel}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href="/contact"
                className="btn-vibrant mt-6 block rounded-full px-5 py-3 text-center font-bold text-navy-950"
              >
                Send Your Message
              </Link>
            </div>
          </aside>
        </Container>
      </section>
      {related.length > 0 && (
        <section className="bg-canvas">
          <Container className="py-16 lg:py-20">
            <Eyebrow>{group.title}</Eyebrow>
            <h2 className="mt-3 font-display text-3xl font-bold text-navy-950">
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

/** Group index (new grouping page; intro + cards are old copy only). */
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
      <section className="bg-canvas">
        <Container className="py-16 lg:py-20">
          {group.intro[1] && (
            <p className="mb-10 max-w-3xl text-lg leading-relaxed text-slate-700">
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
