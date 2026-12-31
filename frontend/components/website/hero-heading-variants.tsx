"use client";

import { useState } from "react";

const VARIANTS = [
  "Classic Editorial",
  "Arch Plaque",
  "Stacked Caps",
  "Navy Plaque",
  "Outline Ghost",
  "Ruled Lines",
  "Metallic Gradient",
] as const;

/**
 * Temporary heading-design picker: 7 designs, SAME heading text in every one
 * ("Cranfield Commonwealth Trust Limited" + the incorporated kicker).
 * Pick one (buttons top-left of the hero), then the other six get removed.
 */
export function HeroHeadingVariants({ kicker }: { kicker: string }) {
  const [variant, setVariant] = useState(1);

  return (
    <>
      <div className="absolute top-24 left-3 z-40 flex flex-col items-start gap-2 sm:top-28 sm:left-6">
        <p className="rounded-full border border-navy-950/10 bg-white/85 px-3 py-1 text-[11px] font-bold tracking-wide text-navy-900 shadow-sm backdrop-blur">
          Heading {variant}/7 · {VARIANTS[variant - 1]}
        </p>
        <div
          className="flex gap-1.5 rounded-full border border-navy-950/10 bg-white/85 p-1.5 shadow-sm backdrop-blur"
          role="group"
          aria-label="Heading design picker"
        >
          {VARIANTS.map((name, i) => (
            <button
              key={name}
              type="button"
              onClick={() => setVariant(i + 1)}
              aria-pressed={variant === i + 1}
              aria-label={`Heading design ${i + 1}: ${name}`}
              className={`h-8 w-8 rounded-full text-sm font-bold transition-all ${
                variant === i + 1
                  ? "bg-navy-950 text-white shadow"
                  : "text-navy-900 hover:bg-ivory"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>

      <p className="animate-fade-up inline-flex items-center gap-2.5 rounded-full border border-champagne-400/50 bg-white/70 px-5 py-2 text-[11px] font-bold tracking-[0.28em] text-gold-700 uppercase shadow-sm backdrop-blur sm:text-xs">
        <span
          aria-hidden="true"
          className="h-2 w-2 animate-pulse rounded-full bg-gradient-to-r from-champagne-400 to-cyan-500"
        />
        {kicker}
      </p>

      {variant === 1 && (
        <h1 className="mt-8 font-display text-5xl leading-[1.02] font-medium text-navy-950 sm:text-7xl xl:text-[5.4rem]">
          <span className="hero-line">
            <span>Cranfield Commonwealth</span>
          </span>{" "}
          <span className="hero-line">
            <span
              style={{ animationDelay: "140ms" }}
              className="animate-gradient-x bg-gradient-to-r from-champagne-500 via-gold-600 to-cyan-700 bg-[length:200%_auto] bg-clip-text text-transparent italic"
            >
              Trust Limited
            </span>
          </span>
        </h1>
      )}

      {variant === 2 && (
        <h1 className="animate-fade-up mx-auto mt-9 max-w-2xl rounded-t-[10rem] rounded-b-[2rem] border-2 border-champagne-400/70 bg-white/55 px-6 pt-12 pb-10 shadow-lift backdrop-blur sm:px-12">
          <span
            aria-hidden="true"
            className="mx-auto mb-6 block h-2 w-2 rotate-45 bg-gradient-to-br from-champagne-400 to-gold-600 shadow-[0_0_14px_rgb(212_179_106/0.9)]"
          />
          <span className="block font-display text-[11vw] leading-[1.08] font-medium text-navy-950 sm:text-6xl">
            Cranfield{" "}
            <span className="bg-gradient-to-r from-navy-950 via-gold-600 to-champagne-500 bg-clip-text text-transparent">
              Commonwealth
            </span>
          </span>
          <span
            aria-hidden="true"
            className="mx-auto mt-7 flex max-w-[220px] items-center gap-3"
          >
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-champagne-500" />
            <span className="h-1.5 w-1.5 rotate-45 bg-champagne-500" />
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-champagne-500" />
          </span>
          <span className="mt-6 block text-sm font-extrabold tracking-[0.5em] text-gold-700 uppercase sm:text-base">
            Trust Limited
          </span>
        </h1>
      )}

      {variant === 3 && (
        <h1 className="animate-fade-up mt-10 font-sans font-extrabold tracking-[0.08em] text-navy-950 uppercase">
          <span className="block text-[13vw] leading-[1.05] sm:text-7xl xl:text-[5.2rem]">
            Cranfield
          </span>
          <span className="mt-2 block bg-gradient-to-r from-gold-700 via-champagne-500 to-gold-600 bg-clip-text text-[9vw] leading-[1.1] tracking-[0.22em] text-transparent sm:text-5xl xl:text-[3.4rem]">
            Commonwealth
          </span>
          <span className="mt-4 block text-lg font-bold tracking-[0.65em] text-slate-500 sm:text-xl">
            Trust Limited
          </span>
        </h1>
      )}

      {variant === 4 && (
        <h1 className="animate-fade-up relative mx-auto mt-9 max-w-3xl overflow-hidden rounded-[2.2rem] bg-navy-950 px-6 py-12 shadow-lift sm:px-14">
          <span
            aria-hidden="true"
            className="animate-aurora absolute -top-24 left-1/2 h-56 w-[480px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(212_179_106/0.40),rgb(34_211_238/0.16),transparent)] blur-3xl"
          />
          <span className="relative block font-display text-[11vw] leading-[1.08] font-medium text-ivory sm:text-6xl xl:text-[4.4rem]">
            Cranfield Commonwealth
          </span>
          <span className="animate-gradient-x relative mt-3 block bg-gradient-to-r from-champagne-300 via-gold-400 to-cyan-300 bg-[length:200%_auto] bg-clip-text font-display text-[11vw] leading-[1.08] text-transparent italic sm:text-6xl xl:text-[4.4rem]">
            Trust Limited
          </span>
        </h1>
      )}

      {variant === 5 && (
        <h1 className="animate-fade-up mt-9 font-display font-bold">
          <span className="block text-[12vw] leading-[1.04] tracking-tight text-transparent [-webkit-text-stroke:2px_rgb(11_26_43/0.75)] sm:text-7xl xl:text-[5.6rem]">
            Cranfield Commonwealth
          </span>
          <span className="mt-1 block bg-gradient-to-r from-gold-700 via-champagne-500 to-gold-600 bg-clip-text text-[12vw] leading-[1.04] text-transparent italic drop-shadow-[0_10px_24px_rgb(184_147_74/0.35)] sm:text-7xl xl:text-[5.6rem]">
            Trust Limited
          </span>
        </h1>
      )}

      {variant === 6 && (
        <h1 className="animate-fade-up mx-auto mt-10 max-w-2xl font-display font-medium text-navy-950">
          <span className="flex items-center gap-5">
            <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-transparent to-champagne-500" />
            <span className="text-[12vw] leading-none sm:text-7xl">Cranfield</span>
            <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-l from-transparent to-champagne-500" />
          </span>
          <span className="mt-4 flex items-center gap-5">
            <span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-champagne-500" />
            <span className="flex-1 text-[10vw] leading-none tracking-[0.06em] sm:text-6xl">
              Commonwealth
            </span>
            <span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-champagne-500" />
          </span>
          <span className="mt-6 flex items-center gap-5">
            <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-transparent to-navy-950/40" />
            <span className="bg-gradient-to-r from-gold-700 to-champagne-500 bg-clip-text text-[10vw] leading-none text-transparent italic sm:text-6xl">
              Trust Limited
            </span>
            <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-l from-transparent to-navy-950/40" />
          </span>
        </h1>
      )}

      {variant === 7 && (
        <h1 className="animate-fade-up mt-9 font-display font-semibold">
          <span className="animate-gradient-x block bg-gradient-to-r from-navy-950 via-gold-600 to-cyan-700 bg-[length:220%_auto] bg-clip-text text-[12vw] leading-[1.05] tracking-[-0.01em] text-transparent drop-shadow-[0_12px_30px_rgb(8_22_39/0.14)] sm:text-7xl xl:text-[5.6rem]">
            Cranfield Commonwealth
          </span>
          <span className="animate-gradient-x mt-1 block bg-gradient-to-r from-gold-700 via-champagne-400 to-gold-600 bg-[length:220%_auto] bg-clip-text text-[12vw] leading-[1.05] text-transparent italic drop-shadow-[0_12px_30px_rgb(184_147_74/0.30)] sm:text-7xl xl:text-[5.6rem]">
            Trust Limited
          </span>
          <span
            aria-hidden="true"
            className="mx-auto mt-8 flex max-w-xs items-center justify-center gap-3"
          >
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-champagne-500" />
            <span className="h-1.5 w-1.5 rotate-45 bg-champagne-500 shadow-[0_0_12px_rgb(212_179_106/0.8)]" />
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-champagne-500" />
          </span>
        </h1>
      )}
    </>
  );
}
