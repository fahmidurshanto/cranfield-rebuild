"use client";

import { useEffect, useRef, useState } from "react";

const VARIANTS = [
  "Aurora Silk",
  "Golden Particles",
  "Ocean Waves",
  "Constellation",
  "Spotlight Marble",
  "Orbit Rings",
  "Prism Mesh",
] as const;

/**
 * Temporary hero-design picker: 7 animated, interactive backgrounds.
 * Pick one (buttons top-right of the hero), then the other six get removed.
 */
export function HeroVariants() {
  const [variant, setVariant] = useState(1);
  const [mouse, setMouse] = useState({ x: 50, y: 35 });
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: -9999, y: -9999 });

  useEffect(() => {
    const onMove = (event: MouseEvent) => {
      const section = rootRef.current?.parentElement;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      mouseRef.current = { x, y };
      setMouse({
        x: Math.max(0, Math.min(100, (x / rect.width) * 100)),
        y: Math.max(0, Math.min(100, (y / rect.height) * 100)),
      });
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  // Canvas variants: 2 = golden particles, 4 = constellation network.
  useEffect(() => {
    if (variant !== 2 && variant !== 4) return;
    const canvas = canvasRef.current;
    const section = rootRef.current?.parentElement;
    if (!canvas || !section) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    type Dot = { x: number; y: number; vx: number; vy: number; r: number; hue: number };
    let dots: Dot[] = [];

    const resize = () => {
      const rect = section.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = variant === 2 ? 90 : 70;
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: variant === 2 ? -(0.25 + Math.random() * 0.7) : (Math.random() - 0.5) * 0.35,
        r: variant === 2 ? 1 + Math.random() * 2.6 : 1.2 + Math.random() * 1.8,
        hue: Math.random(),
      }));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(section);

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      const m = mouseRef.current;
      for (const dot of dots) {
        const dx = dot.x - m.x;
        const dy = dot.y - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < 140) {
          const force = (140 - dist) / 140;
          dot.x += (dx / dist) * force * (variant === 2 ? 2.2 : 1.1);
          dot.y += (dy / dist) * force * (variant === 2 ? 2.2 : 1.1);
        }
        dot.x += dot.vx;
        dot.y += dot.vy;
        if (dot.y < -10) { dot.y = height + 10; dot.x = Math.random() * width; }
        if (dot.y > height + 10) dot.y = -10;
        if (dot.x < -10) dot.x = width + 10;
        if (dot.x > width + 10) dot.x = -10;

        const gold = dot.hue > 0.35;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
        ctx.fillStyle = gold ? "rgba(184,147,74,0.75)" : "rgba(8,145,178,0.65)";
        ctx.shadowColor = gold ? "rgba(212,179,106,0.9)" : "rgba(34,211,238,0.8)";
        ctx.shadowBlur = variant === 2 ? 12 : 6;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      if (variant === 4) {
        for (let i = 0; i < dots.length; i++) {
          for (let j = i + 1; j < dots.length; j++) {
            const a = dots[i];
            const b = dots[j];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (dist < 130) {
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.strokeStyle = `rgba(29,58,90,${(1 - dist / 130) * 0.28})`;
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          }
          const a = dots[i];
          const dist = Math.hypot(a.x - m.x, a.y - m.y);
          if (dist < 180) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(m.x, m.y);
            ctx.strokeStyle = `rgba(184,147,74,${(1 - dist / 180) * 0.55})`;
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [variant]);

  const pick = (next: number) => {
    setVariant(next);
  };

  const px = (mouse.x - 50) / 50; // -1..1
  const py = (mouse.y - 50) / 50;

  return (
    <>
      <div ref={rootRef} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {variant === 1 && (
          <>
            <div className="animate-aurora absolute -top-48 left-[8%] h-[560px] w-[760px] rounded-full bg-[radial-gradient(closest-side,rgb(212_179_106/0.45),transparent)] blur-3xl" style={{ transform: `translate(${px * 34}px, ${py * 22}px)` }} />
            <div className="animate-aurora absolute top-10 right-[4%] h-[520px] w-[680px] rounded-full bg-[radial-gradient(closest-side,rgb(34_211_238/0.30),rgb(167_139_250/0.18),transparent)] blur-3xl" style={{ animationDelay: "-6s", transform: `translate(${px * -28}px, ${py * 18}px)` }} />
            <div className="animate-aurora absolute bottom-[-220px] left-1/3 h-[480px] w-[820px] rounded-full bg-[radial-gradient(closest-side,rgb(244_114_182/0.16),rgb(212_179_106/0.22),transparent)] blur-3xl" style={{ animationDelay: "-11s" }} />
            <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(11_26_43/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(11_26_43/0.04)_1px,transparent_1px)] bg-[size:72px_72px] [mask-image:radial-gradient(ellipse_75%_60%_at_50%_0%,black,transparent)]" />
          </>
        )}

        {variant === 2 && (
          <>
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgb(212_179_106/0.22),transparent),radial-gradient(ellipse_55%_45%_at_85%_30%,rgb(34_211_238/0.14),transparent)]" />
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          </>
        )}

        {variant === 3 && (
          <>
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(247_243_234)_0%,rgb(224_242_254/0.55)_55%,rgb(207_250_254/0.7)_100%)]" />
            <svg className="hero-waves absolute bottom-0 left-0 h-[46%] w-[200%]" viewBox="0 0 2880 420" preserveAspectRatio="none" style={{ transform: `translateX(${px * -18}px)` }}>
              <path className="hero-wave hero-wave--a" d="M0,210 C240,120 480,300 720,210 C960,120 1200,300 1440,210 C1680,120 1920,300 2160,210 C2400,120 2640,300 2880,210 L2880,420 L0,420 Z" fill="rgba(34,211,238,0.20)" />
              <path className="hero-wave hero-wave--b" d="M0,260 C240,180 480,340 720,260 C960,180 1200,340 1440,260 C1680,180 1920,340 2160,260 C2400,180 2640,340 2880,260 L2880,420 L0,420 Z" fill="rgba(184,147,74,0.22)" />
              <path className="hero-wave hero-wave--c" d="M0,320 C240,250 480,390 720,320 C960,250 1200,390 1440,320 C1680,250 1920,390 2160,320 C2400,250 2640,390 2880,320 L2880,420 L0,420 Z" fill="rgba(14,32,54,0.16)" />
            </svg>
            <div className="animate-aurora absolute -top-40 left-1/2 h-[480px] w-[860px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(212_179_106/0.32),transparent)] blur-3xl" />
          </>
        )}

        {variant === 4 && (
          <>
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_60%_at_50%_0%,rgb(219_234_254/0.65),transparent),radial-gradient(ellipse_50%_40%_at_80%_20%,rgb(212_179_106/0.20),transparent)]" />
            <div className="absolute inset-0 bg-[radial-gradient(rgb(11_26_43/0.10)_1px,transparent_1px)] bg-[size:34px_34px] [mask-image:radial-gradient(ellipse_80%_65%_at_50%_10%,black,transparent)]" />
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          </>
        )}

        {variant === 5 && (
          <>
            <div className="absolute inset-0 bg-[linear-gradient(135deg,rgb(247_243_234),rgb(239_231_216)_45%,rgb(238_243_249))]" />
            <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(11_26_43/0.055)_1px,transparent_1px),linear-gradient(to_bottom,rgb(11_26_43/0.055)_1px,transparent_1px)] bg-[size:56px_56px]" />
            <div className="absolute inset-0 transition-[background] duration-150" style={{ background: `radial-gradient(560px circle at ${mouse.x}% ${mouse.y}%, rgba(212,179,106,0.42), rgba(34,211,238,0.16) 42%, transparent 68%)` }} />
            <div className="absolute inset-0" style={{ background: `radial-gradient(240px circle at ${mouse.x}% ${mouse.y}%, rgba(255,255,255,0.55), transparent 70%)` }} />
          </>
        )}

        {variant === 6 && (
          <>
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_8%,rgb(212_179_106/0.20),transparent)]" />
            <div className="absolute top-[6%] left-1/2 aspect-square w-[min(920px,130vw)] -translate-x-1/2" style={{ transform: `translate(calc(-50% + ${px * 16}px), ${py * 10}px)` }}>
              <div className="hero-orbit absolute inset-0 rounded-full border border-champagne-500/35" />
              <div className="hero-orbit hero-orbit--reverse absolute inset-[9%] rounded-full border border-dashed border-cyan-600/35" />
              <div className="hero-orbit absolute inset-[19%] rounded-full border border-navy-700/20" />
              <div className="hero-orbit hero-orbit--reverse absolute inset-[30%] rounded-full border border-champagne-500/45" />
              <span className="hero-orbit-dot absolute top-[1.5%] left-1/2 h-3 w-3 rounded-full bg-gradient-to-br from-champagne-300 to-gold-600 shadow-[0_0_18px_rgb(212_179_106/0.9)]" />
              <span className="absolute right-[13%] bottom-[16%] h-2.5 w-2.5 rounded-full bg-cyan-500 shadow-[0_0_16px_rgb(34_211_238/0.9)]" />
              <span className="absolute bottom-[27%] left-[22%] h-2 w-2 rotate-45 bg-gold-500 shadow-[0_0_14px_rgb(212_179_106/0.85)]" />
            </div>
          </>
        )}

        {variant === 7 && (
          <>
            <div className="hero-prism absolute inset-[-20%] opacity-80" style={{ transform: `translate(${px * 22}px, ${py * 14}px)` }} />
            <div className="absolute inset-0 bg-ivory/55 backdrop-blur-[1px]" />
            {[
              "left-[10%] top-[18%] h-24 w-24 rotate-12",
              "right-[12%] top-[24%] h-16 w-16 -rotate-12",
              "left-[18%] bottom-[24%] h-14 w-14 rotate-45",
              "right-[20%] bottom-[30%] h-28 w-28 rotate-6",
              "left-[46%] top-[10%] h-10 w-10 -rotate-45",
            ].map((pos, i) => (
              <span
                key={pos}
                className={`hero-shard absolute ${pos} rounded-[28%] border border-white/70 bg-gradient-to-br from-white/55 via-champagne-300/35 to-cyan-300/35 shadow-lift backdrop-blur-md`}
                style={{ animationDelay: `${i * 0.9}s`, transform: `translate(${px * (10 + i * 6)}px, ${py * (8 + i * 4)}px)` }}
              />
            ))}
          </>
        )}
      </div>

      {/* Temporary picker — removed once a design is chosen */}
      <div className="absolute top-24 right-3 z-40 flex flex-col items-end gap-2 sm:top-28 sm:right-6">
        <p className="rounded-full border border-navy-950/10 bg-white/85 px-3.5 py-1.5 text-[11px] font-bold tracking-wide text-navy-950 shadow-sm backdrop-blur">
          Hero {variant}/7 · {VARIANTS[variant - 1]}
        </p>
        <div className="flex gap-1.5 rounded-full border border-navy-950/10 bg-white/85 p-1.5 shadow-sm backdrop-blur" role="group" aria-label="Hero design picker">
          {VARIANTS.map((name, i) => (
            <button
              key={name}
              type="button"
              onClick={() => pick(i + 1)}
              aria-pressed={variant === i + 1}
              title={name}
              className={`h-8 w-8 rounded-full text-[13px] font-bold transition-all ${
                variant === i + 1
                  ? "bg-navy-950 text-champagne-300 shadow"
                  : "text-navy-700 hover:bg-champagne-300/40"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
