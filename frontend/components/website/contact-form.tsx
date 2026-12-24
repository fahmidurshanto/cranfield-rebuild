"use client";

import { useState } from "react";
import { API_URL } from "@/lib/auth";
import { CONTACT } from "@/lib/website-content";
import { cn } from "@/lib/cn";

type Status = "idle" | "sending" | "success" | "error";

const inputCls =
  "w-full rounded-xl border border-navy-200 bg-white px-4 py-3 text-[16px] text-slate-900 placeholder:text-slate-400 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/30";
const labelCls = "mb-1.5 block text-sm font-bold text-navy-950";

/**
 * Website contact form wired to the Phase 3 backend flow:
 * 1) POST /auth/token { GrantType: "authenticate_site" } mints the scoped
 *    anonymous website token (15 min, no refresh, sendEmail only).
 * 2) POST /business/sendEmail with that token saves the exact old Contact
 *    record and mails the configured recipient (preview file locally).
 * The hidden "Website" honeypot and the backend per-IP rate limit
 * (20 / 15 min) are honoured: a filled honeypot is answered as fake
 * success server-side, and a 429 is shown as a wait-and-retry message.
 */
export function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      Name: String(data.get("Name") || "").trim(),
      Email: String(data.get("Email") || "").trim(),
      Phone: String(data.get("Phone") || "").trim(),
      CompanyName: String(data.get("CompanyName") || "").trim(),
      Subject: String(data.get("Subject") || "").trim(),
      Message: String(data.get("Message") || "").trim(),
      Website: String(data.get("Website") || ""),
    };

    setStatus("sending");
    setError("");
    try {
      const tokenRes = await fetch(`${API_URL}/auth/token`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ GrantType: "authenticate_site" }),
      });
      const tokenData = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokenData?.login_token) {
        throw new Error(
          tokenRes.status === 429
            ? "Too many messages from this connection. Please wait a few minutes and try again."
            : "We could not start your message just now. Please try again, or email us directly.",
        );
      }

      const res = await fetch(`${API_URL}/business/sendEmail`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${tokenData.login_token}`,
        },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          res.status === 429
            ? "Too many messages from this connection. Please wait a few minutes and try again."
            : body?.message ||
                "Your message could not be sent. Please check the form and try again.",
        );
      }
      form.reset();
      setStatus("success");
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error
          ? err.message
          : "Your message could not be sent. Please try again, or email us directly.",
      );
    }
  }

  return (
    <div className="rounded-3xl border border-navy-100 bg-white p-6 shadow-card sm:p-8">
      <h2 className="font-display text-2xl font-bold text-navy-950">
        {CONTACT.formHeading}
      </h2>

      {status === "success" ? (
        <div
          role="status"
          className="animate-fade-in mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-6"
        >
          <p className="font-display text-xl font-bold text-emerald-900">
            Thank you — your message has been sent.
          </p>
          <p className="mt-2 leading-relaxed text-emerald-800">
            We look forward to hearing from you! If you need to add anything,
            you can send another message below.
          </p>
          <button
            type="button"
            onClick={() => setStatus("idle")}
            className="mt-5 rounded-full bg-navy-900 px-6 py-3 font-bold text-white transition-colors hover:bg-navy-700"
          >
            Send another message
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="relative mt-6 space-y-5">
          {status === "error" && (
            <p
              role="alert"
              className="animate-fade-in rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800"
            >
              {error}
            </p>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="contact-name" className={labelCls}>
                Your name <span aria-hidden="true" className="text-gold-700">*</span>
              </label>
              <input
                id="contact-name"
                name="Name"
                required
                maxLength={200}
                autoComplete="name"
                placeholder="Full name"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="contact-email" className={labelCls}>
                Email <span aria-hidden="true" className="text-gold-700">*</span>
              </label>
              <input
                id="contact-email"
                name="Email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="you@example.com"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="contact-phone" className={labelCls}>
                Phone
              </label>
              <input
                id="contact-phone"
                name="Phone"
                type="tel"
                maxLength={50}
                autoComplete="tel"
                placeholder="Phone number"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="contact-company" className={labelCls}>
                Company
              </label>
              <input
                id="contact-company"
                name="CompanyName"
                maxLength={200}
                autoComplete="organization"
                placeholder="Company name"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-subject" className={labelCls}>
              Subject <span aria-hidden="true" className="text-gold-700">*</span>
            </label>
            <input
              id="contact-subject"
              name="Subject"
              required
              maxLength={300}
              placeholder="How can we help?"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="contact-message" className={labelCls}>
              Message <span aria-hidden="true" className="text-gold-700">*</span>
            </label>
            <textarea
              id="contact-message"
              name="Message"
              required
              maxLength={5000}
              rows={6}
              placeholder="Tell us about your development or enquiry…"
              className={cn(inputCls, "resize-y")}
            />
          </div>

          {/* Honeypot: hidden from people, filled by bots. The backend
              answers a filled honeypot as fake success and saves nothing. */}
          <div aria-hidden="true" className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0">
            <label htmlFor="contact-website">Website</label>
            <input
              id="contact-website"
              name="Website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
            />
          </div>

          <button
            type="submit"
            disabled={status === "sending"}
            className="w-full rounded-full bg-navy-900 px-7 py-4 text-base font-bold text-white transition-colors hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {status === "sending" ? "Sending…" : "Send Message"}
          </button>
        </form>
      )}
    </div>
  );
}
