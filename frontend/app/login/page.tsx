"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { API_URL, saveSession } from "@/lib/auth";
import { BrandLockup, BrandMark } from "@/components/brand";
import {
  Alert,
  Button,
  Field,
  IconEye,
  IconEyeOff,
  IconFolder,
  IconLock,
  IconShield,
  IconUsers,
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

const HIGHLIGHTS = [
  {
    icon: <IconShield className="h-5 w-5" />,
    title: "Records kept exactly as before",
    text: "Your customer record and trust fields carry over unchanged.",
  },
  {
    icon: <IconFolder className="h-5 w-5" />,
    title: "Documents in one place",
    text: "Upload, download and manage your documents securely.",
  },
  {
    icon: <IconUsers className="h-5 w-5" />,
    title: "Same account, new portal",
    text: "Sign in with the email and password you already use.",
  },
];

function BrandPanel() {
  return (
    <section className="relative hidden overflow-hidden bg-navy-950 lg:flex lg:w-[46%] lg:flex-col lg:justify-between">
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(640px 420px at 15% -10%, rgb(199 156 61 / 0.28), transparent 65%), radial-gradient(560px 480px at 115% 115%, rgb(55 93 136 / 0.5), transparent 65%)",
        }}
      />
      <svg
        aria-hidden="true"
        className="absolute -right-24 -bottom-24 h-[420px] w-[420px] text-white/[0.05]"
        viewBox="0 0 100 100"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.6"
      >
        {[46, 38, 30, 22, 14].map((r) => (
          <circle key={r} cx="50" cy="50" r={r} />
        ))}
      </svg>
      <div className="relative px-12 pt-12">
        <BrandLockup />
      </div>
      <div className="relative px-12">
        <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.22em] text-gold-300 uppercase">
          <span className="h-px w-8 bg-gold-400" aria-hidden="true" />
          Customer portal
        </p>
        <h1 className="mt-4 max-w-md font-display text-[42px] leading-[1.12] font-bold tracking-tight text-white">
          Your trust records, <span className="text-gold-300 italic">beautifully</span> in order.
        </h1>
        <ul className="mt-10 space-y-5">
          {HIGHLIGHTS.map((item) => (
            <li key={item.title} className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-gold-300">
                {item.icon}
              </span>
              <span>
                <span className="block text-sm font-bold text-white">{item.title}</span>
                <span className="mt-0.5 block max-w-sm text-sm text-navy-200">{item.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className="relative px-12 pb-10 text-xs text-navy-300">
        Cranfield Commonwealth Trust · Secure sign-in
      </p>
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
    <main className="flex min-h-dvh">
      <BrandPanel />
      <section className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div
          aria-hidden="true"
          className="absolute inset-0 lg:hidden"
          style={{
            backgroundImage:
              "radial-gradient(480px 300px at 50% -10%, rgb(199 156 61 / 0.18), transparent 65%)",
          }}
        />
        <div className="relative w-full max-w-md animate-fade-up">
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLockup dark />
          </div>
          <div className="rounded-3xl border border-slate-200/80 bg-white p-7 shadow-lift sm:p-9">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-gold-300 lg:hidden">
              <BrandMark className="h-8 w-8" />
            </span>
            <h2 className="mt-4 font-display text-[28px] font-bold tracking-tight text-navy-950 lg:mt-0">
              Welcome back
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Sign in to the Commonwealth Trust portal with your existing account.
            </p>

            <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate={false}>
              <Field label="Email address" htmlFor="email">
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </Field>
              <Field label="Password" htmlFor="password">
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your password"
                    className="pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-navy-800"
                  >
                    {showPassword ? <IconEyeOff className="h-5 w-5" /> : <IconEye className="h-5 w-5" />}
                  </button>
                </div>
              </Field>

              {error && <Alert>{error}</Alert>}

              <Button type="submit" size="lg" loading={busy} className="w-full">
                {!busy && <IconLock className="h-4.5 w-4.5" />}
                {busy ? "Signing in…" : "Sign in securely"}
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
    </main>
  );
}
