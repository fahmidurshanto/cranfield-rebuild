"use client";

// Phase 3C: public self-signup. Same design system as /login and
// /set-password. The backend (POST /auth/signup) creates an Active
// customer with the old role set [annonymous, customer, appuser] and the
// chosen password hashed — no activation email, sign in straight away.
// Roles/permissions are never sent from here; the server forces them.

import { useState } from "react";
import Link from "next/link";
import { API_URL } from "@/lib/auth";
import { BrandLockup } from "@/components/brand";
import {
  Alert,
  Button,
  ButtonLink,
  Field,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconLock,
  Input,
} from "@/components/ui";

function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} htmlFor={id}>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          required
          autoComplete="new-password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="pr-12"
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-navy-800"
        >
          {show ? <IconEyeOff className="h-5 w-5" /> : <IconEye className="h-5 w-5" />}
        </button>
      </div>
    </Field>
  );
}

export default function SignupPage() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  // Honeypot: hidden from people, filled by bots. The backend answers a
  // fake success and creates nothing when this arrives non-empty.
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!firstName.trim() || !lastName.trim()) {
      setError("Please enter your first and last name.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match. Please type the same password twice.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/auth/signup`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          FirstName: firstName.trim(),
          LastName: lastName.trim(),
          Email: email.trim(),
          Phone: phone.trim(),
          Password: password,
          Website: website,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          res.status === 409
            ? "An account with this email already exists. Try signing in instead."
            : body.message || "Could not create your account. Please try again.",
        );
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your account");
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center px-4 py-10 sm:px-8">
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(640px 420px at 50% -10%, rgb(199 156 61 / 0.22), transparent 65%), radial-gradient(560px 480px at 90% 110%, rgb(55 93 136 / 0.16), transparent 65%)",
        }}
      />
      <div className="relative w-full max-w-lg animate-fade-up">
        <div className="mb-8 flex justify-center">
          <BrandLockup dark />
        </div>
        <div className="rounded-3xl border border-slate-200/80 bg-white p-7 shadow-lift sm:p-9">
          {done ? (
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                <IconCheck className="h-7 w-7" />
              </span>
              <h2 className="mt-5 font-display text-[28px] font-bold tracking-tight text-navy-950">
                Account created
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Welcome to the Cranfield Commonwealth Trust portal. Sign in
                with your email address and the password you just chose.
              </p>
              <ButtonLink href="/login" size="lg" className="mt-7 w-full">
                <IconLock className="h-4.5 w-4.5" /> Go to sign in
              </ButtonLink>
            </div>
          ) : (
            <>
              <h2 className="font-display text-[28px] font-bold tracking-tight text-navy-950">
                Create your account
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Register for the Commonwealth Trust customer portal. Your
                account is ready to use as soon as you sign up.
              </p>

              <form onSubmit={onSubmit} className="mt-7 space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="First name" htmlFor="first-name">
                    <Input
                      id="first-name"
                      required
                      autoComplete="given-name"
                      autoFocus
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="First name"
                    />
                  </Field>
                  <Field label="Last name" htmlFor="last-name">
                    <Input
                      id="last-name"
                      required
                      autoComplete="family-name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Last name"
                    />
                  </Field>
                </div>
                <Field label="Email address" htmlFor="email">
                  <Input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </Field>
                <Field label="Phone (optional)" htmlFor="phone">
                  <Input
                    id="phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Your phone number"
                  />
                </Field>
                <div className="grid gap-5 sm:grid-cols-2">
                  <PasswordField
                    id="password"
                    label="Password"
                    value={password}
                    onChange={setPassword}
                    placeholder="At least 8 characters"
                  />
                  <PasswordField
                    id="confirm-password"
                    label="Confirm password"
                    value={confirm}
                    onChange={setConfirm}
                    placeholder="Type it again"
                  />
                </div>

                {/* Honeypot — people never see or fill this. */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                  <label htmlFor="website">Website</label>
                  <input
                    id="website"
                    name="Website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                {error && <Alert>{error}</Alert>}

                <Button type="submit" size="lg" loading={busy} className="w-full">
                  {!busy && <IconCheck className="h-4.5 w-4.5" />}
                  {busy ? "Creating account…" : "Create account"}
                </Button>
                <p className="text-center text-[13px] text-slate-500">
                  Already have an account?{" "}
                  <Link href="/login" className="font-semibold text-navy-700 hover:text-navy-900">
                    Sign in
                  </Link>
                </p>
              </form>
            </>
          )}
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">
          Cranfield Commonwealth Trust · Secure registration
        </p>
      </div>
    </main>
  );
}
