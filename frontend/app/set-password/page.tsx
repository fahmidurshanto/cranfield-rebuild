"use client";

// Phase 3B: public set-password page reached from the activation email
// (/set-password?token=...). The token is the credential — no login needed
// or wanted here. Success sends the customer to the normal sign-in page.

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
  autoFocus = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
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
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="At least 8 characters"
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

function SetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || searchParams.get("ActivationId") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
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
      const res = await fetch(`${API_URL}/auth/setPassword`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ActivationId: token, Password: password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          body.message ||
            "This activation link is invalid or has expired. Ask your administrator to resend the activation email.",
        );
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not set your password");
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
          <IconCheck className="h-7 w-7" />
        </span>
        <h2 className="mt-5 font-display text-[28px] font-bold tracking-tight text-navy-950">
          Password set
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Your account is now active. Sign in with your email address and the
          password you just chose.
        </p>
        <ButtonLink href="/login" size="lg" className="mt-7 w-full">
          <IconLock className="h-4.5 w-4.5" /> Go to sign in
        </ButtonLink>
      </div>
    );
  }

  return (
    <>
      <h2 className="font-display text-[28px] font-bold tracking-tight text-navy-950">
        Set your password
      </h2>
      <p className="mt-1.5 text-sm text-slate-500">
        Choose a password for your Cranfield Commonwealth Trust customer
        portal account. This link works once.
      </p>

      {!token ? (
        <div className="mt-7 space-y-5">
          <Alert>
            This page needs the activation link from your email. Please open
            the full link, or ask your administrator to resend the activation
            email.
          </Alert>
          <ButtonLink href="/login" variant="secondary" size="lg" className="w-full">
            Back to sign in
          </ButtonLink>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-7 space-y-5">
          <PasswordField
            id="new-password"
            label="New password"
            value={password}
            onChange={setPassword}
            autoFocus
          />
          <PasswordField
            id="confirm-password"
            label="Confirm new password"
            value={confirm}
            onChange={setConfirm}
          />
          {error && <Alert>{error}</Alert>}
          <Button type="submit" size="lg" loading={busy} className="w-full">
            {!busy && <IconLock className="h-4.5 w-4.5" />}
            {busy ? "Setting password…" : "Set password"}
          </Button>
          <p className="text-center text-[13px] text-slate-500">
            Already set your password?{" "}
            <Link href="/login" className="font-semibold text-navy-700 hover:text-navy-900">
              Sign in
            </Link>
          </p>
        </form>
      )}
    </>
  );
}

export default function SetPasswordPage() {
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
      <div className="relative w-full max-w-md animate-fade-up">
        <div className="mb-8 flex justify-center">
          <BrandLockup dark />
        </div>
        <div className="rounded-3xl border border-slate-200/80 bg-white p-7 shadow-lift sm:p-9">
          <Suspense
            fallback={<p className="text-sm text-slate-500">Loading…</p>}
          >
            <SetPasswordForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">
          Cranfield Commonwealth Trust · Secure account activation
        </p>
      </div>
    </main>
  );
}
