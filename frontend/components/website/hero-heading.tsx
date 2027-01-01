/**
 * Chosen hero heading — Swiss style: left-aligned black grotesque caps,
 * red bar, mono kicker on a hard rule. Wording is the original heading
 * text, unchanged; only the presentation was designed.
 */
export function HeroHeading({ kicker }: { kicker: string }) {
  return (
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
  );
}
