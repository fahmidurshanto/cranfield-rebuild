import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Container,
  CtaBand,
  Eyebrow,
  PageGrid,
} from "@/components/website/blocks";
import { GROUPS, HOME, OVERVIEW, pagesInGroup, SITE } from "@/lib/website-content";

export const metadata: Metadata = {
  title: { absolute: SITE.name },
  description: HOME.aboutLead,
};

export default function HomePage() {
  return (
    <>
      {/* Hero — old home headline + incorporated line over the old photo */}
      <section className="relative overflow-hidden bg-navy-950">
        <Image
          src="/website/opera.jpg"
          alt="Landmark resort destination served by Cranfield Commonwealth Trust"
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-950/70 to-navy-950/20"
        />
        <Container className="relative py-20 sm:py-24 lg:py-32">
          <p className="animate-fade-up text-xs font-bold tracking-[0.26em] text-gold-300 uppercase sm:text-sm">
            {HOME.heroKicker}
          </p>
          <h1 className="animate-fade-up mt-4 max-w-3xl font-display text-4xl leading-[1.12] font-bold text-white sm:text-5xl lg:text-6xl">
            {HOME.heroTitle}
          </h1>
          <p className="animate-fade-up mt-6 max-w-2xl text-lg leading-relaxed text-navy-100 sm:text-xl">
            {HOME.aboutLead}
          </p>
          <div className="animate-fade-up mt-9 flex flex-wrap gap-3">
            <Link
              href="/overview"
              className="rounded-full bg-gold-500 px-7 py-3.5 font-bold text-navy-950 transition-colors hover:bg-gold-400"
            >
              Discover CCTL
            </Link>
            <Link
              href="/contact"
              className="rounded-full border border-white/40 px-7 py-3.5 font-bold text-white transition-colors hover:bg-white/10"
            >
              Contact Us
            </Link>
          </div>
        </Container>
      </section>

      {/* About CCTL — old home copy */}
      <section className="bg-white">
        <Container className="grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <Eyebrow>{HOME.aboutHeading}</Eyebrow>
            <h2 className="mt-3 font-display text-3xl leading-tight font-bold text-navy-950 sm:text-4xl">
              Every solution we provide is tailored to your unique needs.
            </h2>
            <p className="mt-5 text-[17px] leading-[1.85] text-slate-700">
              {HOME.aboutLead}
            </p>
            {HOME.aboutParagraphs
              .filter(
                (paragraph) =>
                  paragraph !==
                  "Every solution we provide is tailored to your unique needs.",
              )
              .map((paragraph) => (
              <p key={paragraph} className="mt-5 text-[17px] leading-[1.85] text-slate-700">
                {paragraph}
              </p>
            ))}
            <Link
              href="/overview"
              className="mt-8 inline-block rounded-full bg-navy-900 px-7 py-3.5 font-bold text-white transition-colors hover:bg-navy-700"
            >
              Our Overview
            </Link>
          </div>
          <div className="relative">
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-lift">
              <Image
                src="/website/cityline.jpg"
                alt="City skyline at a shared ownership resort destination"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
            <dl className="relative z-10 mx-4 -mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-navy-100 bg-navy-100 shadow-lift sm:mx-8">
              {HOME.stats.map((stat) => (
                <div key={stat.label} className="bg-white px-5 py-4">
                  <dt className="order-2 mt-1 block text-[13px] leading-snug font-semibold text-slate-500">
                    {stat.label}
                  </dt>
                  <dd className="font-display text-2xl font-bold text-navy-950">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>

      {/* Regions — old home region selector */}
      <section className="bg-canvas">
        <Container className="py-16 lg:py-20">
          <div className="max-w-3xl">
            <Eyebrow>Regions</Eyebrow>
            <h2 className="mt-3 font-display text-3xl font-bold text-navy-950 sm:text-4xl">
              Where we work
            </h2>
            <p className="mt-4 text-[17px] leading-relaxed text-slate-700">
              {HOME.regionsIntro}
            </p>
            <p className="mt-3 text-[17px] leading-relaxed text-slate-700">
              {OVERVIEW.lead}
            </p>
          </div>
          <ul className="mt-10 grid gap-6 sm:grid-cols-3">
            {HOME.regions.map((region) => (
              <li
                key={region.name}
                className="rounded-3xl border border-navy-100 bg-white p-8 text-center shadow-card"
              >
                <Image
                  src={region.image}
                  alt={region.alt}
                  width={600}
                  height={545}
                  className="mx-auto h-36 w-auto object-contain"
                />
                <h3 className="mt-5 font-display text-xl font-bold tracking-wide text-navy-950 uppercase">
                  {region.name}
                </h3>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Shared ownership models, services, finance — old pages as cards */}
      {GROUPS.map((group, index) => (
        <section key={group.key} className={index % 2 === 0 ? "bg-white" : "bg-canvas"}>
          <Container className="py-16 lg:py-20">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-3xl">
                <Eyebrow>{group.title}</Eyebrow>
                <h2 className="mt-3 font-display text-3xl font-bold text-navy-950 sm:text-4xl">
                  {group.title}
                </h2>
                <p className="mt-4 text-[17px] leading-relaxed text-slate-700">
                  {group.intro[0]}
                </p>
              </div>
              <Link
                href={group.href}
                className="rounded-full border border-navy-200 px-6 py-3 font-bold text-navy-900 transition-colors hover:border-gold-500 hover:text-gold-700"
              >
                View all
              </Link>
            </div>
            <div className="mt-10">
              <PageGrid pages={pagesInGroup(group.key)} />
            </div>
          </Container>
        </section>
      ))}

      {/* Trust / capability summary — old overview copy */}
      <section className="bg-navy-950">
        <Container className="py-16 lg:py-20">
          <Eyebrow>Overview</Eyebrow>
          <h2 className="mt-3 max-w-3xl font-display text-3xl leading-tight font-bold text-white sm:text-4xl">
            {OVERVIEW.intro}
          </h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {OVERVIEW.capabilities.map((capability) => (
              <li
                key={capability}
                className="flex gap-3 rounded-2xl border border-white/10 bg-white/5 px-5 py-5 leading-relaxed text-navy-100"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 h-2 w-2 shrink-0 rotate-45 bg-gold-400"
                />
                <span>{capability}</span>
              </li>
            ))}
            <li className="flex items-center rounded-2xl bg-gold-500 px-5 py-5">
              <p className="font-display text-lg leading-snug font-bold text-navy-950">
                {OVERVIEW.closing}
              </p>
            </li>
          </ul>
        </Container>
      </section>

      <CtaBand />
    </>
  );
}
