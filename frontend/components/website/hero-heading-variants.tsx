"use client";

import { useState } from "react";

const VARIANTS = [
  "Swiss Brutalist",
  "Editorial Overlap",
  "Dark Cinematic",
  "Minimal Corporate",
  "Art Deco Frame",
  "Sticker Pills",
  "Broadsheet Masthead",
] as const;

/**
 * Temporary heading-design picker: 7 TRULY different kinds of design
 * (different layout, alignment, type system, colour and shape — not
 * recolours of one another), SAME heading text in every one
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

      {/* 1 — SWISS BRUTALIST: left-aligned, black grotesque caps, red bar,
          mono kicker on a hard rule. No serif, no gold, no centring. */}
      {variant === 1 && (
        <div className="animate-fade-up text-left">
          <p className="border-t-4 border-black pt-3 font-mono text-[10px] font-bold tracking-[0.18em] text-black uppercase sm:text-[11px]">
            {kicker}
          </p>
          <h1 className="mt-6 font-sans font-black tracking-[-0.03em] text-black uppercase">
            <span className="block text-[15vw] leading-[0.92] sm:text-8xl xl:text-[7rem]">
              Cranfield
            </span>
            <span className="block text-[10.5vw] leading-[0.98] sm:text-6xl xl:text-[4.6rem]">
              Commonwealth
            </span>
            <span className="mt-4 flex items-center gap-4 text-[8vw] leading-none sm:text-5xl xl:text-[3.4rem]">
              <span aria-hidden="true" className="h-[0.72em] w-[0.28em] shrink-0 bg-red-600" />
              Trust Limited
            </span>
          </h1>
        </div>
      )}

      {/* 2 — EDITORIAL OVERLAP: fashion-magazine italic serif, lines offset
          and overlapping, burgundy + olive, thin vertical rule. */}
      {variant === 2 && (
        <div className="animate-fade-up relative px-2 sm:px-10">
          <span
            aria-hidden="true"
            className="absolute top-2 bottom-2 left-0 hidden w-px bg-rose-900/40 sm:block"
          />
          <p className="text-left font-display text-xs tracking-[0.32em] text-rose-900 uppercase italic sm:text-sm">
            {kicker}
          </p>
          <h1 className="mt-4 font-display font-normal">
            <span className="block -rotate-2 text-left text-[14vw] leading-[0.95] text-rose-950 italic sm:text-8xl xl:text-[6.8rem]">
              Cranfield
            </span>
            <span className="relative z-10 -mt-[0.35em] block rotate-1 text-right text-[10vw] leading-[0.95] font-bold tracking-tight text-lime-800 sm:text-7xl xl:text-[5.4rem]">
              Commonwealth
            </span>
            <span className="mt-3 block text-center text-[7vw] leading-none tracking-[0.42em] text-slate-700 uppercase sm:text-3xl">
              Trust Limited
            </span>
          </h1>
        </div>
      )}

      {/* 3 — DARK CINEMATIC: full dark panel, glowing cyan mono/condensed
          feel, scanline texture, left aligned inside the panel. */}
      {variant === 3 && (
        <div className="animate-fade-up relative overflow-hidden rounded-none bg-black px-6 py-10 text-left shadow-[0_30px_80px_rgb(0_0_0/0.45)] sm:px-10 sm:py-12">
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent,transparent_3px,rgb(103_232_249/0.06)_3px,rgb(103_232_249/0.06)_4px)]"
          />
          <span
            aria-hidden="true"
            className="absolute -top-20 right-0 h-56 w-56 rounded-full bg-cyan-400/25 blur-3xl"
          />
          <p className="relative font-mono text-[10px] tracking-[0.3em] text-cyan-300 uppercase sm:text-[11px]">
            {kicker}
          </p>
          <h1 className="relative mt-6 font-sans font-extrabold tracking-[0.02em] uppercase">
            <span className="block text-[12vw] leading-[1.02] text-white drop-shadow-[0_0_18px_rgb(103_232_249/0.55)] sm:text-7xl xl:text-[5.2rem]">
              Cranfield
            </span>
            <span className="block text-[9vw] leading-[1.05] text-cyan-300 drop-shadow-[0_0_22px_rgb(34_211_238/0.8)] sm:text-6xl xl:text-[4.2rem]">
              Commonwealth
            </span>
            <span className="mt-5 inline-block border border-fuchsia-400/70 px-4 py-2 font-mono text-sm font-bold tracking-[0.45em] text-fuchsia-300 sm:text-base">
              Trust Limited
            </span>
          </h1>
        </div>
      )}

      {/* 4 — MINIMAL CORPORATE: quiet SaaS style, sentence case, medium
          weight, small blue dot, yellow highlighter swipe. Lots of air. */}
      {variant === 4 && (
        <div className="animate-fade-up mx-auto max-w-2xl text-left">
          <p className="inline-flex items-center gap-2 rounded-md bg-blue-50 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-blue-700 uppercase">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-blue-600" />
            {kicker}
          </p>
          <h1 className="mt-8 font-sans text-[11vw] leading-[1.12] font-medium tracking-[-0.02em] text-slate-900 sm:text-6xl xl:text-[4.3rem]">
            Cranfield Commonwealth{" "}
            <span className="bg-[linear-gradient(transparent_58%,rgb(253_224_71/0.85)_58%)] px-1 whitespace-nowrap">
              Trust Limited
            </span>
            <span aria-hidden="true" className="text-blue-600">.</span>
          </h1>
        </div>
      )}

      {/* 5 — ART DECO FRAME: symmetrical, double gold frame with stepped
          corners, sunburst rays, letter-spaced small caps. */}
      {variant === 5 && (
        <div className="animate-fade-up relative mx-auto max-w-2xl border-2 border-gold-600/80 px-5 py-10 sm:px-12 sm:py-12">
          <span aria-hidden="true" className="pointer-events-none absolute inset-2 border border-gold-600/50" />
          <span aria-hidden="true" className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-gold-600" />
          <span aria-hidden="true" className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-gold-600" />
          <span
            aria-hidden="true"
            className="mx-auto mb-6 flex items-end justify-center gap-1.5"
          >
            {[-36, -24, -12, 0, 12, 24, 36].map((deg) => (
              <span
                key={deg}
                className="block h-8 w-0.5 origin-bottom bg-gradient-to-t from-gold-600 to-champagne-400"
                style={{ transform: `rotate(${deg}deg)` }}
              />
            ))}
          </span>
          <p className="relative text-[10px] font-bold tracking-[0.34em] text-gold-700 uppercase sm:text-[11px]">
            {kicker}
          </p>
          <h1 className="relative mt-6 font-display font-medium tracking-[0.14em] text-navy-950 uppercase">
            <span className="block text-[10vw] leading-[1.15] sm:text-6xl">Cranfield</span>
            <span className="mt-2 block text-[7.5vw] leading-[1.2] text-gold-700 sm:text-4xl">
              Commonwealth
            </span>
            <span className="mt-5 block text-sm font-bold tracking-[0.6em] text-navy-950 sm:text-base">
              Trust Limited
            </span>
          </h1>
        </div>
      )}

      {/* 6 — STICKER PILLS: each word a chunky rotated coloured pill,
          playful modern, heavy rounded sans, drop shadows. */}
      {variant === 6 && (
        <div className="animate-fade-up">
          <p className="inline-block -rotate-1 rounded-full bg-slate-900 px-4 py-1.5 text-[10px] font-extrabold tracking-[0.2em] text-white uppercase shadow-lg sm:text-[11px]">
            {kicker}
          </p>
          <h1 className="mt-8 flex flex-col items-center gap-3 font-sans font-black tracking-tight sm:gap-4">
            <span className="-rotate-2 rounded-full bg-violet-600 px-7 py-2 text-[11vw] leading-[1.05] text-white shadow-[0_16px_36px_rgb(124_58_237/0.45)] sm:px-10 sm:text-7xl">
              Cranfield
            </span>
            <span className="rotate-1 rounded-full bg-amber-400 px-7 py-2 text-[8.5vw] leading-[1.05] text-slate-950 shadow-[0_16px_36px_rgb(245_158_11/0.45)] sm:px-10 sm:text-6xl">
              Commonwealth
            </span>
            <span className="-rotate-1 rounded-full bg-emerald-500 px-7 py-2 text-[8.5vw] leading-[1.05] text-white shadow-[0_16px_36px_rgb(16_185_129/0.45)] sm:px-10 sm:text-6xl">
              Trust Limited
            </span>
          </h1>
        </div>
      )}

      {/* 7 — BROADSHEET MASTHEAD: newspaper nameplate, black on white,
          thick/thin rules above and below, small-caps serif, no colour. */}
      {variant === 7 && (
        <div className="animate-fade-up bg-white px-4 py-8 shadow-[0_1px_0_rgb(0_0_0/0.08)] sm:px-10">
          <div aria-hidden="true" className="border-t-8 border-black" />
          <div aria-hidden="true" className="mt-1 border-t border-black" />
          <p className="mt-4 font-display text-[10px] tracking-[0.28em] text-black uppercase sm:text-[11px]">
            {kicker}
          </p>
          <h1 className="mt-4 font-display font-black tracking-[-0.01em] text-black [font-variant:small-caps]">
            <span className="block text-[12.5vw] leading-[1.02] sm:text-7xl xl:text-[5.4rem]">
              Cranfield Commonwealth
            </span>
            <span className="mt-1 block text-[10vw] leading-[1.05] font-medium italic sm:text-6xl xl:text-[4.4rem]">
              Trust Limited
            </span>
          </h1>
          <div aria-hidden="true" className="mt-6 border-t border-black" />
          <div aria-hidden="true" className="mt-1 border-t-4 border-black" />
        </div>
      )}
    </>
  );
}
