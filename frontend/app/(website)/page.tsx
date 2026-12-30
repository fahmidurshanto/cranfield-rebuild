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
import { Reveal } from "@/components/website/reveal";

export const metadata: Metadata = {
  title: { absolute: SITE.name },
  description: HOME.aboutLead,
};

export default function HomePage() {
  return (
    <>
      {/* Hero — light vibrant editorial: centred type + image collage */}
      <section className="relative overflow-hidden bg-ivory">
        <div aria-hidden="true" className="animate-aurora absolute -top-40 left-1/2 h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(212_179_106/0.35),rgb(34_211_238/0.16),transparent)] blur-3xl" />
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_right,rgb(11_26_43/0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgb(11_26_43/0.045)_1px,transparent_1px)] bg-[size:72px_72px] [mask-image:radial-gradient(ellipse_75%_60%_at_50%_0%,black,transparent)]" />
        <div className="relative mx-auto max-w-7xl px-6 pt-36 sm:pt-40 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <p className="animate-fade-up inline-flex items-center gap-2.5 rounded-full border border-champagne-400/50 bg-white/70 px-5 py-2 text-[11px] font-bold tracking-[0.28em] text-gold-700 uppercase shadow-sm backdrop-blur sm:text-xs">
              <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-gradient-to-r from-champagne-400 to-cyan-500" />
              {HOME.heroKicker}
            </p>
            <h1 className="mt-8 font-display text-5xl leading-[1.02] font-medium text-navy-950 sm:text-7xl xl:text-[5.4rem]">
              <span className="hero-line"><span>Cranfield Commonwealth</span></span>
              <span className="hero-line"><span style={{animationDelay:"140ms"}} className="animate-gradient-x bg-gradient-to-r from-champagne-500 via-gold-600 to-cyan-700 bg-[length:200%_auto] bg-clip-text text-transparent italic">Trust Limited</span></span>
            </h1>
            <p className="animate-fade-up mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-slate-600" style={{animationDelay:"220ms"}}>{HOME.aboutLead}</p>
            <div className="animate-fade-up mt-10 flex flex-wrap justify-center gap-3" style={{animationDelay:"320ms"}}>
              <Link href="/overview" className="btn-gold rounded-full px-9 py-4 font-bold text-navy-950">Discover CCTL</Link>
              <Link href="/contact" className="rounded-full border border-navy-200 bg-white/80 px-9 py-4 font-bold text-navy-950 backdrop-blur transition-all hover:-translate-y-0.5 hover:border-champagne-400 hover:shadow-lift">Contact Us</Link>
            </div>
          </div>

          <div className="relative mt-16 grid grid-cols-12 items-end gap-4 pb-14 sm:gap-6 lg:mt-20">
            <div className="group relative col-span-3 hidden aspect-[3/4] overflow-hidden rounded-[2rem] shadow-lift md:block">
              <Image src="/website/europe.jpg" alt="European resort destination served by Cranfield Commonwealth Trust" fill sizes="25vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-950/45 to-transparent" />
              <p className="absolute bottom-5 left-5 text-xs font-bold tracking-[0.25em] text-white uppercase">Europe</p>
            </div>
            <div className="group relative col-span-12 aspect-[16/10] overflow-hidden rounded-[2.2rem] shadow-lift ring-1 ring-navy-950/10 md:col-span-6 md:aspect-[4/3]">
              <Image src="/website/opera-landscape.jpg" alt="Sydney harbour at dusk, a Cranfield Commonwealth Trust destination" fill priority sizes="(max-width: 768px) 100vw, 50vw" className="animate-kenburns object-cover" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-950/55 via-transparent to-transparent" />
              <div className="animate-float-slow absolute top-5 left-5 rounded-2xl border border-white/40 bg-white/85 px-5 py-3 shadow-lift backdrop-blur">
                <p className="font-display text-2xl font-bold text-navy-950">£2.5 billion</p>
                <p className="text-[11px] font-bold tracking-widest text-slate-500 uppercase">Property assets managed</p>
              </div>
              <p className="absolute right-6 bottom-6 text-xs font-bold tracking-[0.25em] text-white uppercase">Asia Pacific</p>
            </div>
            <div className="group relative col-span-3 hidden aspect-[3/4] overflow-hidden rounded-[2rem] shadow-lift md:block">
              <Image src="/website/cityline.jpg" alt="City skyline at a shared ownership resort destination" fill sizes="25vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-950/45 to-transparent" />
              <p className="absolute bottom-5 left-5 text-xs font-bold tracking-[0.25em] text-white uppercase">Americas</p>
            </div>
            <div aria-hidden="true" className="animate-float-slow absolute -top-6 right-2 hidden rounded-2xl border border-champagne-300/60 bg-navy-950 px-5 py-3 shadow-lift lg:block" style={{animationDelay:"1.2s"}}>
              <p className="font-display text-xl font-bold text-champagne-300">25+ years</p>
              <p className="text-[11px] font-bold tracking-widest text-white/60 uppercase">Industry experience</p>
            </div>
          </div>

          <dl className="relative grid grid-cols-2 gap-x-8 gap-y-8 border-t border-navy-950/10 py-10 lg:grid-cols-4">
            {HOME.stats.map((stat) => (
              <div key={stat.label} className="text-center lg:text-left">
                <dd className="animate-gradient-x bg-gradient-to-r from-navy-950 via-gold-600 to-cyan-700 bg-[length:200%_auto] bg-clip-text font-display text-3xl font-bold text-transparent">{stat.value}</dd>
                <dt className="mt-1.5 text-[12px] leading-snug font-semibold tracking-wide text-slate-500 uppercase">{stat.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* About CCTL — old home copy */}
      <section className="bg-ivory">
        <Container className="grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
          <Reveal>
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
              className="mt-8 inline-block rounded-full bg-gradient-to-r from-navy-900 via-navy-700 to-cyan-800 bg-[length:200%_auto] px-7 py-3.5 font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-right hover:shadow-lift"
            >
              Our Overview
            </Link>
          </Reveal>
          <Reveal delay={140} className="relative">
            <div className="card-shine relative aspect-[4/3] overflow-hidden rounded-3xl shadow-lift">
              <Image
                src="/website/cityline.jpg"
                alt="City skyline at a shared ownership resort destination"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover transition-transform duration-[1400ms] hover:scale-110"
              />
            </div>
            <dl className="relative z-10 mx-4 -mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-navy-100 bg-navy-100 shadow-lift sm:mx-8">
              {HOME.stats.map((stat) => (
                <div key={stat.label} className="bg-white px-5 py-4 transition-colors hover:bg-gold-100/60">
                  <dt className="order-2 mt-1 block text-[13px] leading-snug font-semibold text-slate-500">
                    {stat.label}
                  </dt>
                  <dd className="bg-gradient-to-r from-navy-950 via-gold-600 to-cyan-700 bg-clip-text font-display text-2xl font-bold text-transparent">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Reveal>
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
          <Reveal><ul className="mt-10 grid gap-6 sm:grid-cols-3">
            {HOME.regions.map((region) => (
              <li
                key={region.name}
                className="group relative overflow-hidden rounded-3xl border border-navy-100 bg-white p-8 text-center shadow-card transition-all duration-500 hover:-translate-y-2 hover:border-gold-400/70 hover:shadow-lift"
              >
                <Image
                  src={region.image}
                  alt={region.alt}
                  width={600}
                  height={545}
                  className="mx-auto h-36 w-auto object-contain transition-transform duration-700 group-hover:scale-110 group-hover:-rotate-2"
                />
                <h3 className="mt-5 font-display text-xl font-bold tracking-wide text-navy-950 uppercase">
                  {region.name}
                </h3>
              </li>
            ))}
          </ul></Reveal>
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
                className="rounded-full border border-navy-200 px-6 py-3 font-bold text-navy-900 transition-all hover:-translate-y-0.5 hover:border-gold-500 hover:bg-gold-100/50 hover:text-gold-700"
              >
                View all
              </Link>
            </div>
            <Reveal className="mt-10">
              <PageGrid pages={pagesInGroup(group.key)} />
            </Reveal>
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
                className="flex gap-3 rounded-2xl border border-white/10 bg-white/5 px-5 py-5 leading-relaxed text-navy-100 backdrop-blur transition-all duration-500 hover:-translate-y-1 hover:border-gold-400/60 hover:bg-white/10"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 h-2 w-2 shrink-0 rotate-45 bg-gold-400"
                />
                <span>{capability}</span>
              </li>
            ))}
            <li className="animate-gradient-x flex items-center rounded-2xl bg-gradient-to-r from-gold-400 via-amber-500 to-gold-500 bg-[length:200%_auto] px-5 py-5">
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
