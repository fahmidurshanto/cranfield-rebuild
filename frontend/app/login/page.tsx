"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { API_URL, saveSession } from "@/lib/auth";
import { BrandMark } from "@/components/brand";
import {
  Alert,
  Button,
  Field,
  IconEye,
  IconEyeOff,
  IconLock,
  IconUser,
  Input,
} from "@/components/ui";

const DEMO_ACCOUNTS = [
  [
    "Admin",
    process.env.NEXT_PUBLIC_DEMO_ADMIN_EMAIL || "admin@local.test",
    process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD || "Admin@12345",
  ],
  [
    "Customer",
    process.env.NEXT_PUBLIC_DEMO_CUSTOMER_EMAIL || "customer@local.test",
    process.env.NEXT_PUBLIC_DEMO_CUSTOMER_PASSWORD || "Customer@12345",
  ],
] as const;

function CornerMotif({ className }: { className: string }) {
  const grid = [0, 150, 300, 450, 600];
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 600 600" fill="none">
      {/* Subtle navy geometric shades */}
      <polygon points="300,0 600,0 600,150 450,300 300,150" fill="#1b3a5c" opacity="0.45" />
      <polygon points="0,300 150,150 300,300 150,450 0,450" fill="#16324f" opacity="0.35" />
      <polygon points="450,450 600,300 600,600 450,600" fill="#1b3a5c" opacity="0.3" />
      <rect x="82" y="332" width="86" height="86" fill="#24486e" opacity="0.35" />
      {/* Thin blue grid */}
      {grid.map((v) => (
        <g key={v} stroke="#7d9bbd" strokeWidth="1" opacity="0.28">
          <line x1={v} y1="0" x2={v} y2="600" />
          <line x1="0" y1={v} x2="600" y2={v} />
        </g>
      ))}
      {/* Faint diagonals in outer cells */}
      <g stroke="#7d9bbd" strokeWidth="1" opacity="0.35">
        <line x1="150" y1="300" x2="300" y2="150" />
        <line x1="450" y1="450" x2="600" y2="600" />
        <line x1="0" y1="150" x2="150" y2="300" />
      </g>
      {/* Gold axes through the motif centre */}
      <g stroke="#c9a24d" strokeWidth="1.4" opacity="0.85">
        <line x1="150" y1="300" x2="600" y2="300" />
        <line x1="300" y1="0" x2="300" y2="450" />
        <line x1="300" y1="300" x2="600" y2="0" />
      </g>
      {/* Interlocking quarter-circle arcs: one circle per cell around centre */}
      <g stroke="#c9a24d" strokeWidth="1.4" opacity="0.9">
        <ellipse cx="300" cy="300" rx="150" ry="64" />
        <ellipse cx="300" cy="300" rx="64" ry="150" />
      </g>
    </svg>
  );
}

function LeftEdgeMotif({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 360 560" fill="none">
      {/* Chevron/triangle shades clipped by the panel left edge */}
      <polygon points="0,70 120,190 0,310" fill="#24486e" opacity="0.38" />
      <polygon points="0,330 110,440 0,550" fill="#1b3a5c" opacity="0.34" />
      <polygon points="70,280 250,90 250,280" fill="#16324f" opacity="0.3" />
      <polygon points="70,280 250,280 250,500" fill="#132c4a" opacity="0.28" />
      {/* Vertical + horizontal axes through the motif centre */}
      <g stroke="#7d9bbd" strokeWidth="1.2" opacity="0.5">
        <line x1="250" y1="30" x2="250" y2="530" />
        <line x1="0" y1="280" x2="340" y2="280" />
      </g>
      {/* Faint blue diagonals forming the chevrons */}
      <g stroke="#8fb0d4" strokeWidth="1.2" opacity="0.55">
        <line x1="0" y1="60" x2="250" y2="280" />
        <line x1="90" y1="70" x2="250" y2="215" />
        <line x1="0" y1="280" x2="250" y2="500" />
        <line x1="70" y1="280" x2="250" y2="90" />
      </g>
      {/* Small quarter arc sweeping into the vertical axis, as in the sample */}
      <path d="M250 500 Q 320 400 345 360" stroke="#8fb0d4" strokeWidth="1.2" opacity="0.45" />
    </svg>
  );
}

function GeometricPattern() {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      {/* Top-right motif, clipped by panel top/right edges */}
      <CornerMotif className="absolute -top-[20px] -right-[110px] h-[440px] w-[440px] opacity-70" />
      {/* Element 03: middle-left triangular/line motif, clipped by left edge */}
      <LeftEdgeMotif className="absolute top-[42%] -left-[45px] h-[500px] w-[320px] -translate-y-1/2 opacity-80" />
      {/* Bottom-left motif: same motif rotated 180 degrees */}
      <CornerMotif className="absolute -bottom-[20px] -left-[110px] h-[440px] w-[440px] rotate-180 opacity-70" />
    </div>
  );
}

function BrandPanel() {
  return (
    <section className="relative hidden overflow-hidden bg-navy-950 lg:flex lg:w-[52%] lg:flex-col lg:justify-between">
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(150deg, #132c4a 0%, #0a1c31 55%, #061222 100%), radial-gradient(640px 420px at 85% -10%, rgb(199 156 61 / 0.16), transparent 65%)",
        }}
      />
      <GeometricPattern />
      <div className="relative px-14 pt-14">
        <span className="flex items-center gap-3.5">
          <BrandMark className="h-12 w-12 text-gold-300" />
          <span className="text-[15px] leading-snug font-bold tracking-[0.14em] text-white uppercase">
            Cranfield
            <br />
            Commonwealth
            <br />
            Trust Limited
          </span>
        </span>
      </div>
      <div className="relative px-14">
        <p className="text-[12px] font-bold tracking-[0.24em] text-gold-300 uppercase">
          Secure Trustee &amp; Client Portal
        </p>
        <h1 className="mt-5 max-w-lg font-display text-[46px] leading-[1.14] font-bold tracking-tight text-white">
          Fiduciary Excellence.
          <br />
          Multi-Generational
          <br />
          Stewardship.
        </h1>
        <p className="mt-6 max-w-md text-[15px] leading-relaxed text-navy-100">
          Access your secure portal to view your trust records, manage your
          documents, and stay connected with your Cranfield administrator.
        </p>
      </div>
      <div className="relative px-14 pb-12">
        <div className="border-t border-white/15 pt-6 text-[13px] leading-relaxed text-navy-200">
          <p>
            Need assistance? Contact us at{" "}
            <a
              href="mailto:support@cranfieldcommonwealthtrustltd.com"
              className="font-semibold text-white hover:text-gold-300"
            >
              support@cranfieldcommonwealthtrustltd.com
            </a>{" "}
            or{" "}
            <a href="tel:+61893450828" className="font-semibold text-white hover:text-gold-300">
              (08) 9345 0828
            </a>
            .
          </p>
        </div>
      </div>
    </section>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/auth/token`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ Email: email, Password: password, GrantType: "password" }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message || "Incorrect email or password");
      saveSession(body.login_token, body.refresh_token, body.user);
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col bg-white">
      <div className="flex flex-1">
        <BrandPanel />
        <section
          className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-8"
          style={{
            backgroundImage:
              "radial-gradient(720px 520px at 70% 0%, rgb(179 199 221 / 0.35), transparent 65%), linear-gradient(180deg, #fbfcfe 0%, #eef3f9 100%)",
          }}
        >
          <div className="relative w-full max-w-[520px] animate-fade-up">
            <div className="mb-8 flex justify-center lg:hidden">
              <span className="flex items-center gap-3">
                <BrandMark className="h-11 w-11 text-navy-800" />
                <span className="text-[13px] leading-snug font-bold tracking-[0.14em] text-navy-950 uppercase">
                  Cranfield
                  <br />
                  Commonwealth Trust Limited
                </span>
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-7 shadow-lift sm:p-10">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-100 text-gold-600">
                <IconLock className="h-7 w-7" />
              </span>
              <h2 className="mt-5 text-center text-[26px] font-bold tracking-tight text-navy-950">
                Sign In to Your Account
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-center text-sm leading-relaxed text-slate-500">
                Enter your credentials to access the Cranfield Commonwealth
                secure portal.
              </p>

              <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate={false}>
                <Field label="Email address" htmlFor="email">
                  <div className="relative">
                    <IconUser className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      autoFocus
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="min-h-12 rounded-lg pl-11"
                    />
                  </div>
                </Field>
                <Field label="Password" htmlFor="password">
                  <div className="relative">
                    <IconLock className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Your password"
                      className="min-h-12 rounded-lg pr-12 pl-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-navy-800"
                    >
                      {showPassword ? (
                        <IconEyeOff className="h-5 w-5" />
                      ) : (
                        <IconEye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </Field>

                {error && <Alert>{error}</Alert>}

                <Button
                  type="submit"
                  variant="gold"
                  size="lg"
                  loading={busy}
                  className="min-h-12 w-full rounded-lg text-[15px]"
                >
                  {!busy && <IconLock className="h-4.5 w-4.5" />}
                  {busy ? "Signing in…" : "Sign In securely"}
                </Button>
              </form>

              <p className="mt-6 text-center text-[13px] text-slate-500">
                Customer accounts are created by Cranfield administrators.
              </p>

              <div className="mt-7 rounded-2xl border border-dashed border-gold-300 bg-gold-100/50 px-4 py-3.5">
                <p className="text-[11px] font-bold tracking-[0.16em] text-gold-700 uppercase">
                  Local demo — tap to fill
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {DEMO_ACCOUNTS.map(([label, demoEmail, demoPassword]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setEmail(demoEmail);
                        setPassword(demoPassword);
                        setError("");
                      }}
                      className="min-h-9 cursor-pointer rounded-full border border-gold-300 bg-white px-3.5 text-[13px] font-semibold text-navy-900 transition-all duration-200 hover:-translate-y-px hover:border-gold-500 hover:shadow-sm"
                    >
                      {label} · {demoEmail}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <p className="mt-6 text-center text-xs text-slate-400">
              Trouble signing in? Contact your Cranfield administrator.
            </p>
          </div>
        </section>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 sm:px-10">
        <p>
          © {new Date().getFullYear()} Cranfield Commonwealth Trust Limited. All
          rights reserved.
        </p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1">
          <Link href="/" className="hover:text-navy-800">
            Home
          </Link>
          <Link href="/overview" className="hover:text-navy-800">
            Overview
          </Link>
          <Link href="/services" className="hover:text-navy-800">
            Services
          </Link>
          <Link href="/contact" className="hover:text-navy-800">
            Contact
          </Link>
        </nav>
      </footer>
    </main>
  );
}
