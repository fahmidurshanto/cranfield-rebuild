import type { Metadata } from "next";
import Image from "next/image";
import { Container, CtaBand, Eyebrow, PageHero } from "@/components/website/blocks";
import { OVERVIEW } from "@/lib/website-content";

export const metadata: Metadata = {
  title: "Overview",
  description: OVERVIEW.lead,
};

export default function OverviewPage() {
  return (
    <>
      <PageHero
        kicker="Cranfield Commonwealth Trust Limited"
        title={OVERVIEW.title}
        lead={OVERVIEW.lead}
        image="/website/opera-landscape.jpg"
        imageAlt="Resort destination served by Cranfield Commonwealth Trust"
        crumbs={[{ label: "Home", href: "/" }, { label: "Overview" }]}
      />

      <section className="bg-ivory">
        <Container className="grid gap-12 py-16 lg:grid-cols-[1fr_420px] lg:py-20">
          <article className="max-w-3xl text-[17px]">
            <h2 className="font-display text-[1.55rem] leading-[1.45] font-bold text-ink">
              {OVERVIEW.intro}
            </h2>
            {OVERVIEW.paragraphs.map((paragraph) => (
              <p key={paragraph} className="mt-5 leading-[1.8] text-slate-700">
                {paragraph}
              </p>
            ))}
          </article>
          <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] shadow-lift">
              <Image
                src="/website/europe.jpg"
                alt="European resort destination"
                fill
                sizes="(max-width: 1024px) 100vw, 420px"
                className="object-cover"
              />
            </div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] shadow-lift">
              <Image
                src="/website/asia-city.jpg"
                alt="Asia Pacific city destination"
                fill
                sizes="(max-width: 1024px) 100vw, 420px"
                className="object-cover"
              />
            </div>
          </div>
        </Container>
      </section>

      <section className="bg-ivory-deep/40">
        <Container className="py-16 lg:py-20">
          <Eyebrow>What we do</Eyebrow>
          <h2 className="mt-3 max-w-3xl font-display text-3xl leading-tight font-bold text-balance text-ink sm:text-[2.1rem]">
            Industry-leading experience, end to end
          </h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {OVERVIEW.capabilities.map((capability) => (
              <li
                key={capability}
                className="flex gap-3 border-b border-champagne-400/40 px-1 py-5 text-[15px] leading-[1.75] text-slate-700"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 h-2 w-2 shrink-0 rotate-45 bg-champagne-400"
                />
                <span>{capability}</span>
              </li>
            ))}
            <li className="flex items-center rounded-[24px] bg-ink px-6 py-6">
              <p className="font-display text-lg leading-snug font-bold text-white">
                {OVERVIEW.closing}
              </p>
            </li>
          </ul>
        </Container>
      </section>

      <section className="bg-ivory">
        <Container className="py-16 lg:py-20">
          <div className="text-center">
            <p className="text-xs font-bold tracking-[0.24em] text-champagne-500 uppercase">
              {OVERVIEW.teamKicker}
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold text-balance text-ink sm:text-[2.1rem]">
              {OVERVIEW.teamHeading}
            </h2>
          </div>
          <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {OVERVIEW.team.map((member) => (
              <li
                key={member.name}
                className="group overflow-hidden rounded-[24px] border border-champagne-400/50 bg-ivory text-center transition-all duration-500 hover:-translate-y-1.5 hover:shadow-lift"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-navy-50">
                  <Image
                    src={member.image}
                    alt={member.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover object-top"
                  />
                </div>
                <div className="px-5 py-5">
                  <h3 className="font-display text-xl font-bold text-ink">
                    {member.name}
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-champagne-500">
                    {member.role}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <CtaBand />
    </>
  );
}
