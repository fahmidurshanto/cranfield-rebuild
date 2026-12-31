import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Container, CtaBand, Eyebrow } from "@/components/website/blocks";
import { CountUp } from "@/components/website/count-up";
import {
  GROUPS,
  HOME,
  OVERVIEW,
  pageHref,
  pagesInGroup,
  SITE,
} from "@/lib/website-content";
import { Reveal } from "@/components/website/reveal";

export const metadata: Metadata = {
  title: { absolute: SITE.name },
  description: HOME.aboutLead,
};

const REGION_PHOTOS = [
  "/website/europe.jpg",
  "/website/cityline.jpg",
  "/website/asia-city.jpg",
];

export default function HomePage() {
  const [sharedGroup, servicesGroup, financeGroup] = GROUPS;
  const sharedPages = pagesInGroup(sharedGroup.key);
  const servicePages = pagesInGroup(servicesGroup.key);
  const [featuredService, ...restServices] = servicePages;
  const financePages = pagesInGroup(financeGroup.key);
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
            <h1 className="relative isolate mt-9 font-display text-navy-950">
              <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-64 w-[min(42rem,90vw)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(212_179_106/0.28),rgb(34_211_238/0.10),transparent)] blur-3xl" />
              <span className="hero-line pb-1">
                <span className="bg-gradient-to-b from-navy-700 via-navy-950 to-navy-800 bg-clip-text text-[3.65rem] leading-[0.95] font-semibold tracking-[-0.035em] text-transparent [filter:drop-shadow(0_12px_26px_rgb(8_22_39/0.14))] sm:text-[5.5rem] xl:text-[6.75rem]">
                  Cranfield
                </span>
              </span>
              <span className="hero-line hero-line--commonwealth mt-4 sm:mt-5">
                <span style={{ animationDelay: "130ms" }}>
                  <span aria-hidden="true" className="hero-rule hero-rule--left" />
                  <span className="pl-[0.38em] font-sans text-[1.02rem] font-extrabold tracking-[0.38em] text-navy-700 uppercase sm:text-2xl xl:text-[1.65rem]">
                    Commonwealth
                  </span>
                  <span aria-hidden="true" className="hero-rule hero-rule--right" />
                </span>
              </span>
              <span className="hero-line mt-3 pb-2 sm:mt-4">
                <span
                  style={{ animationDelay: "260ms" }}
                  className="animate-gradient-x bg-gradient-to-r from-gold-700 via-champagne-400 to-gold-600 bg-[length:200%_auto] bg-clip-text pr-2 text-[3rem] leading-[1.05] font-medium text-transparent italic [filter:drop-shadow(0_10px_22px_rgb(169_127_44/0.20))] sm:text-6xl xl:text-[5rem]"
                >
                  Trust Limited
                </span>
              </span>
            </h1>
            <div aria-hidden="true" className="animate-fade-up mx-auto mt-6 flex items-center justify-center gap-3" style={{ animationDelay: "380ms" }}>
              <span className="h-px w-16 bg-gradient-to-r from-transparent to-champagne-500 sm:w-24" />
              <span className="h-2 w-2 rotate-45 bg-gradient-to-br from-champagne-400 to-gold-600 shadow-[0_0_14px_rgb(212_179_106/0.75)]" />
              <span className="h-px w-16 bg-gradient-to-l from-transparent to-champagne-500 sm:w-24" />
            </div>
            <p className="animate-fade-up mx-auto mt-7 max-w-2xl text-[17px] leading-[1.8] text-slate-600" style={{animationDelay:"220ms"}}>{HOME.aboutLead}</p>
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

      {/* 01 About — editorial, oversized number, overlapping image */}
      <section className="relative overflow-hidden bg-ivory">
        <span aria-hidden="true" className="pointer-events-none absolute -top-8 right-2 font-display text-[11rem] leading-none font-bold text-navy-950/[0.05] select-none lg:text-[16rem]">01</span>
        <Container className="relative grid gap-14 py-20 lg:grid-cols-12 lg:py-28">
          <Reveal className="lg:col-span-6">
            <Eyebrow>{HOME.aboutHeading}</Eyebrow>
            <h2 className="mt-5 font-display text-4xl leading-[1.12] font-medium text-navy-950 sm:text-[2.75rem]">
              Every solution we provide is tailored to your{" "}
              <em className="bg-gradient-to-r from-champagne-500 to-cyan-700 bg-clip-text text-transparent">unique needs.</em>
            </h2>
            <div aria-hidden="true" className="mt-8 h-px w-24 bg-gradient-to-r from-champagne-400 to-transparent" />
            <p className="mt-8 text-lg leading-[1.8] text-slate-700">{HOME.aboutLead}</p>
            {HOME.aboutParagraphs
              .filter((p) => p !== "Every solution we provide is tailored to your unique needs.")
              .map((paragraph) => (
                <p key={paragraph} className="mt-5 text-[17px] leading-[1.8] text-slate-600">{paragraph}</p>
              ))}
            <Link href="/overview" className="btn-gold mt-10 inline-block rounded-full px-8 py-4 font-bold text-navy-950">
              Our Overview
            </Link>
          </Reveal>
          <Reveal delay={160} className="relative lg:col-span-6">
            <div className="card-shine relative aspect-[4/5] overflow-hidden rounded-[2.2rem] shadow-lift sm:aspect-[5/4] lg:ml-10 lg:aspect-auto lg:h-full lg:min-h-[540px]">
              <Image src="/website/hero-waterfront.webp" alt="Modern waterfront residence at dusk" fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover transition-transform duration-[1600ms] hover:scale-105" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-950/35 to-transparent" />
            </div>
            <div aria-hidden="true" className="absolute -bottom-6 left-0 hidden rounded-2xl border border-champagne-300/50 bg-navy-950 px-6 py-4 shadow-lift lg:block">
              <p className="font-display text-xl text-champagne-300 italic">Protect. Grow. Legacy.</p>
            </div>
          </Reveal>
        </Container>
      </section>

      {/* Trust indicators — navy band, count-up figures, no cards */}
      <section className="relative overflow-hidden bg-navy-950">
        <div aria-hidden="true" className="animate-aurora absolute -top-32 left-1/4 h-72 w-[640px] rounded-full bg-[radial-gradient(closest-side,rgb(212_179_106/0.28),rgb(34_211_238/0.12),transparent)] blur-3xl" />
        <Container className="relative py-16 lg:py-20">
          <dl className="grid grid-cols-2 gap-y-12 lg:grid-cols-4">
            {HOME.stats.map((stat, i) => (
              <Reveal key={stat.label} delay={i * 110} className={`px-2 text-center lg:px-8 ${i > 0 ? "lg:border-l lg:border-white/10" : ""}`}>
                <dd className="animate-gradient-x bg-gradient-to-r from-champagne-300 via-gold-400 to-cyan-300 bg-[length:200%_auto] bg-clip-text font-display text-4xl font-bold text-transparent sm:text-5xl">
                  <CountUp value={stat.value} />
                </dd>
                <dt className="mx-auto mt-3 max-w-[220px] text-[12px] leading-snug font-semibold tracking-[0.14em] text-white/60 uppercase">{stat.label}</dt>
              </Reveal>
            ))}
          </dl>
        </Container>
      </section>

      {/* 02 Regions — tall editorial panels */}
      <section className="relative overflow-hidden bg-ivory">
        <span aria-hidden="true" className="pointer-events-none absolute top-4 left-2 font-display text-[11rem] leading-none font-bold text-navy-950/[0.05] select-none lg:text-[16rem]">02</span>
        <Container className="relative py-20 lg:py-28">
          <Reveal className="max-w-3xl">
            <Eyebrow>Regions</Eyebrow>
            <h2 className="mt-5 font-display text-4xl leading-[1.12] font-medium text-navy-950 sm:text-[2.75rem]">Where we work</h2>
            <p className="mt-6 text-[17px] leading-[1.8] text-slate-600">{HOME.regionsIntro}</p>
            <p className="mt-3 text-[17px] leading-[1.8] text-slate-600">{OVERVIEW.lead}</p>
          </Reveal>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {HOME.regions.map((region, i) => (
              <Reveal key={region.name} delay={i * 130}>
                <article className="group relative aspect-[3/4] overflow-hidden rounded-[2rem] shadow-lift sm:aspect-[4/5]">
                  <Image src={REGION_PHOTOS[i]} alt={region.alt} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover transition-transform duration-[1400ms] group-hover:scale-110" />
                  <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/20 to-transparent transition-opacity duration-500 group-hover:opacity-90" />
                  <Image src={region.image} alt="" width={600} height={545} aria-hidden="true" className="absolute top-6 right-6 h-20 w-auto opacity-80 brightness-0 invert transition-transform duration-700 group-hover:scale-110" />
                  <div className="absolute right-0 bottom-0 left-0 p-8">
                    <p aria-hidden="true" className="font-display text-sm text-champagne-300 italic">0{i + 1}</p>
                    <h3 className="mt-2 font-display text-2xl leading-tight font-medium text-white sm:text-[1.7rem]">{region.name}</h3>
                    <div aria-hidden="true" className="mt-4 h-[2px] w-10 bg-gradient-to-r from-champagne-400 to-cyan-400 transition-all duration-700 group-hover:w-full" />
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* 03 Shared Ownership Models — numbered rows */}
      <section className="relative overflow-hidden bg-white">
        <span aria-hidden="true" className="pointer-events-none absolute -top-8 right-2 font-display text-[11rem] leading-none font-bold text-navy-950/[0.05] select-none lg:text-[16rem]">03</span>
        <Container className="relative py-20 lg:py-28">
          <Reveal className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-3xl">
              <Eyebrow>{sharedGroup.title}</Eyebrow>
              <h2 className="mt-5 font-display text-4xl leading-[1.12] font-medium text-navy-950 sm:text-[2.75rem]">{sharedGroup.title}</h2>
              <p className="mt-6 text-[17px] leading-[1.8] text-slate-600">{sharedGroup.intro[0]}</p>
            </div>
            <Link href={sharedGroup.href} className="rounded-full border border-navy-200 px-6 py-3 font-bold text-navy-900 transition-all hover:-translate-y-0.5 hover:border-champagne-400 hover:bg-ivory">View all</Link>
          </Reveal>
          <div className="mt-14 border-t border-navy-950/10">
            {sharedPages.map((page, i) => (
              <Reveal key={page.slug} delay={i * 70}>
                <Link href={pageHref(page)} className="group grid items-center gap-3 border-b border-navy-950/10 px-2 py-7 transition-colors duration-500 hover:bg-navy-950 sm:grid-cols-[72px_1fr_auto] sm:gap-8 sm:px-6">
                  <span aria-hidden="true" className="font-display text-lg text-champagne-500 italic">0{i + 1}</span>
                  <span>
                    <span className="block font-display text-2xl font-medium text-navy-950 transition-colors duration-500 group-hover:text-ivory sm:text-3xl">{page.title}</span>
                    <span className="mt-2 line-clamp-2 block max-w-3xl leading-relaxed text-slate-500 transition-colors duration-500 group-hover:text-white/65">{page.lead}</span>
                  </span>
                  <span aria-hidden="true" className="hidden h-12 w-12 items-center justify-center rounded-full border border-navy-200 text-xl text-navy-900 transition-all duration-500 group-hover:translate-x-1 group-hover:border-champagne-400 group-hover:bg-champagne-400 group-hover:text-navy-950 sm:flex">→</span>
                </Link>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* 04 Services — featured + asymmetric grid */}
      <section className="relative overflow-hidden bg-ivory">
        <span aria-hidden="true" className="pointer-events-none absolute top-4 left-2 font-display text-[11rem] leading-none font-bold text-navy-950/[0.05] select-none lg:text-[16rem]">04</span>
        <Container className="relative py-20 lg:py-28">
          <Reveal className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-3xl">
              <Eyebrow>{servicesGroup.title}</Eyebrow>
              <h2 className="mt-5 font-display text-4xl leading-[1.12] font-medium text-navy-950 sm:text-[2.75rem]">{servicesGroup.title}</h2>
              <p className="mt-6 text-[17px] leading-[1.8] text-slate-600">{servicesGroup.intro[0]}</p>
            </div>
            <Link href={servicesGroup.href} className="rounded-full border border-navy-200 bg-white/70 px-6 py-3 font-bold text-navy-900 transition-all hover:-translate-y-0.5 hover:border-champagne-400">View all</Link>
          </Reveal>
          <div className="mt-14 grid gap-6 lg:grid-cols-12">
            <Reveal className="lg:col-span-7">
              <Link href={pageHref(featuredService)} className="group relative block h-full min-h-[420px] overflow-hidden rounded-[2rem] shadow-lift">
                <Image src={featuredService.image} alt={featuredService.imageAlt} fill sizes="(max-width: 1024px) 100vw, 58vw" className="object-cover transition-transform duration-[1400ms] group-hover:scale-105" />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/25 to-transparent" />
                <div className="absolute right-0 bottom-0 left-0 p-8 sm:p-10">
                  <p className="text-[11px] font-bold tracking-[0.28em] text-champagne-300 uppercase">Featured service</p>
                  <h3 className="mt-3 font-display text-3xl font-medium text-white sm:text-4xl">{featuredService.title}</h3>
                  <p className="mt-3 line-clamp-2 max-w-xl leading-relaxed text-white/75">{featuredService.lead}</p>
                </div>
              </Link>
            </Reveal>
            <div className="grid gap-6 sm:grid-cols-2 lg:col-span-5">
              {restServices.map((page, i) => (
                <Reveal key={page.slug} delay={i * 100}>
                  <Link href={pageHref(page)} className="group block h-full overflow-hidden rounded-[1.6rem] border border-navy-950/[0.06] bg-white shadow-card transition-all duration-500 hover:-translate-y-1.5 hover:shadow-lift">
                    <span className="card-shine relative block aspect-[16/9] overflow-hidden">
                      <Image src={page.image} alt={page.imageAlt} fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover transition-transform duration-[1200ms] group-hover:scale-110" />
                    </span>
                    <span className="block p-6">
                      <span className="block font-display text-xl leading-snug font-medium text-navy-950">{page.title}</span>
                      <span className="mt-2 line-clamp-3 block text-sm leading-relaxed text-slate-500">{page.lead}</span>
                      <span aria-hidden="true" className="mt-4 block h-[2px] w-8 bg-gradient-to-r from-champagne-400 to-cyan-500 transition-all duration-700 group-hover:w-full" />
                    </span>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* 05 Finance — dark glass panels */}
      <section className="relative overflow-hidden bg-navy-950">
        <div aria-hidden="true" className="animate-aurora absolute -bottom-40 left-1/3 h-80 w-[720px] rounded-full bg-[radial-gradient(closest-side,rgb(212_179_106/0.30),rgb(34_211_238/0.14),transparent)] blur-3xl" />
        <span aria-hidden="true" className="pointer-events-none absolute -top-8 right-2 font-display text-[11rem] leading-none font-bold text-white/[0.04] select-none lg:text-[16rem]">05</span>
        <Container className="relative py-20 lg:py-28">
          <Reveal className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-3xl">
              <Eyebrow>{financeGroup.title}</Eyebrow>
              <h2 className="mt-5 font-display text-4xl leading-[1.12] font-medium text-white sm:text-[2.75rem]">{financeGroup.title}</h2>
              <p className="mt-6 text-[17px] leading-[1.8] text-white/65">{financeGroup.intro[0]}</p>
            </div>
            <Link href={financeGroup.href} className="btn-ghost-light rounded-full border border-white/30 px-6 py-3 font-bold text-white">View all</Link>
          </Reveal>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {financePages.map((page, i) => (
              <Reveal key={page.slug} delay={i * 130}>
                <Link href={pageHref(page)} className="group block h-full rounded-[1.8rem] border border-white/10 bg-white/[0.05] p-8 backdrop-blur transition-all duration-500 hover:-translate-y-2 hover:border-champagne-400/60 hover:bg-white/[0.09]">
                  <span aria-hidden="true" className="font-display text-4xl text-champagne-400 italic">0{i + 1}</span>
                  <span className="mt-6 block font-display text-2xl leading-snug font-medium text-white">{page.title}</span>
                  <span className="mt-3 line-clamp-4 block leading-relaxed text-white/60">{page.lead}</span>
                  <span aria-hidden="true" className="mt-7 flex items-center gap-2 text-sm font-bold tracking-wide text-champagne-300 uppercase">
                    Explore <span className="transition-transform duration-500 group-hover:translate-x-1.5">→</span>
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* 06 Why Cranfield — editorial checklist */}
      <section className="relative overflow-hidden bg-ivory">
        <span aria-hidden="true" className="pointer-events-none absolute top-4 left-2 font-display text-[11rem] leading-none font-bold text-navy-950/[0.05] select-none lg:text-[16rem]">06</span>
        <Container className="relative grid gap-14 py-20 lg:grid-cols-12 lg:py-28">
          <Reveal className="lg:col-span-5">
            <Eyebrow>Overview</Eyebrow>
            <h2 className="mt-5 font-display text-[1.65rem] leading-[1.45] font-medium text-navy-950 sm:text-[1.9rem]">{OVERVIEW.intro}</h2>
            <div className="card-shine relative mt-10 hidden aspect-[16/10] overflow-hidden rounded-[2rem] shadow-lift lg:block">
              <Image src="/website/opera.jpg" alt="Sydney harbour, a Cranfield Commonwealth Trust destination" fill sizes="40vw" className="object-cover transition-transform duration-[1400ms] hover:scale-105" />
            </div>
          </Reveal>
          <div className="lg:col-span-7">
            <ul className="border-t border-navy-950/10">
              {OVERVIEW.capabilities.map((capability, i) => (
                <Reveal key={capability} delay={i * 90}>
                  <li className="flex gap-5 border-b border-navy-950/10 py-7">
                    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-champagne-300 to-champagne-500 font-bold text-navy-950 shadow-card">✓</span>
                    <span className="text-[15.5px] leading-[1.75] text-slate-700">{capability}</span>
                  </li>
                </Reveal>
              ))}
            </ul>
            <Reveal delay={200}>
              <p className="animate-gradient-x mt-10 rounded-[1.6rem] bg-gradient-to-r from-champagne-300 via-gold-400 to-champagne-400 bg-[length:200%_auto] px-7 py-6 font-display text-lg leading-relaxed font-medium text-navy-950 shadow-lift sm:text-xl">
                {OVERVIEW.closing}
              </p>
            </Reveal>
          </div>
        </Container>
      </section>

      <CtaBand />
    </>
  );
}
