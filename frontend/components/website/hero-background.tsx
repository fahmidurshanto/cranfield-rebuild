"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Hero background matched to the Swiss-style heading: a quiet architectural
 * grid on ivory paper, hairline rules, one large navy ring cropped at the
 * top-right, a small gold disc and a red bar echoing the heading. Colour is
 * restrained (navy / gold / red on ivory) so the black grotesque type stays
 * the loudest thing on screen. Mouse move gives a faint spotlight and a few
 * pixels of parallax on the ring — nothing that fights the type.
 */
export function HeroBackground() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [mouse, setMouse] = useState({ x: 72, y: 18 });

  useEffect(() => {
    const onMove = (event: MouseEvent) => {
      const section = rootRef.current?.parentElement;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      setMouse({
        x: Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)),
        y: Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100)),
      });
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  const px = (mouse.x - 50) / 50; // -1..1
  const py = (mouse.y - 50) / 50;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Ivory paper, cooling to pale blue-grey at the right edge */}
      <div className="absolute inset-0 bg-[linear-gradient(105deg,rgb(250_247_240)_0%,rgb(247_243_234)_46%,rgb(237_241_246)_100%)]" />

      {/* Swiss column grid — 12 columns, hairlines, fading towards the collage */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(11_26_43/0.055)_1px,transparent_1px)] bg-[size:calc(100%/12)_100%] [mask-image:linear-gradient(to_bottom,black_0%,black_52%,transparent_88%)]" />
      {/* Horizontal rules on the same rhythm */}
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(11_26_43/0.045)_1px,transparent_1px)] bg-[size:100%_72px] [mask-image:linear-gradient(to_bottom,black_0%,transparent_62%)]" />

      {/* Faint spotlight following the mouse, navy warmed with gold */}
      <div
        className="absolute inset-0 transition-[background] duration-200"
        style={{
          background: `radial-gradient(620px circle at ${mouse.x}% ${mouse.y}%, rgba(212,179,106,0.20), rgba(11,26,43,0.05) 46%, transparent 70%)`,
        }}
      />

      {/* Large navy ring cropped by the top-right corner, slow parallax */}
      <div
        className="absolute -top-[340px] -right-[240px] h-[720px] w-[720px] rounded-full border-[64px] border-navy-950/[0.07] transition-transform duration-300 ease-out"
        style={{ transform: `translate(${px * -14}px, ${py * -10}px)` }}
      />
      <div
        className="absolute -top-[190px] -right-[90px] h-[420px] w-[420px] rounded-full border border-navy-950/15 transition-transform duration-300 ease-out"
        style={{ transform: `translate(${px * -22}px, ${py * -14}px)` }}
      />
      {/* Gold disc sitting on the ring */}
      <span
        className="animate-float-slow absolute top-[86px] right-[15%] hidden h-14 w-14 rounded-full bg-gradient-to-br from-champagne-300 to-gold-600 shadow-[0_18px_36px_rgb(184_147_74/0.35)] lg:block"
        style={{ transform: `translate(${px * 10}px, ${py * 8}px)` }}
      />
      {/* Red square echoing the heading bar */}
      <span className="absolute top-[300px] right-[6%] hidden h-4 w-4 bg-red-600 lg:block" />

      {/* Ghost initials, outlined only, behind the heading's right side */}
      <span className="absolute top-[120px] right-[3%] hidden font-sans text-[11rem] leading-none font-black tracking-[-0.04em] text-transparent select-none xl:block [-webkit-text-stroke:1.5px_rgb(11_26_43/0.13)]">
        CCTL
      </span>

      {/* Registration crosses on grid intersections */}
      {["left-[8.333%] top-[180px]", "left-[41.666%] top-[108px]", "left-[75%] top-[252px]"].map(
        (pos) => (
          <span key={pos} className={`absolute ${pos} hidden text-navy-950/25 lg:block`}>
            <span className="absolute top-1/2 left-1/2 h-px w-4 -translate-x-1/2 -translate-y-1/2 bg-current" />
            <span className="absolute top-1/2 left-1/2 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-current" />
          </span>
        ),
      )}

      {/* Hard rule closing the hero, black with a red segment — Swiss poster edge */}
      <div className="absolute right-0 bottom-0 left-0 flex h-1.5">
        <span className="w-[18%] bg-red-600" />
        <span className="flex-1 bg-navy-950" />
      </div>
    </div>
  );
}
