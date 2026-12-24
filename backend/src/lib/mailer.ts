import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";

// Phase 3B mail. Two modes, chosen by env only:
//
// - SMTP mode (production): set SMTP_HOST (+ SMTP_PORT, SMTP_USER, SMTP_PASS,
//   SMTP_FROM). Mail goes through that server via nodemailer, like the old
//   backend (which used EMAIL_SERVICE/EMAIL_PORT/EMAIL_USER/EMAIL_PASS).
//   Use NEW credentials from the client/hosting; never reuse the values
//   exposed in the old source ZIP.
// - Preview mode (local dev default, no SMTP_HOST): NOTHING is sent. Each
//   message is written as JSON to backend/.mail-preview/ (git-ignored;
//   override with MAIL_PREVIEW_DIR) so the activation link can be opened
//   locally and tests can read it. This is the only mode used in Phase 3B
//   local work — no real mail is ever sent from a dev machine by default.
//
// APP_BASE_URL is the portal origin used in activation links
// (default http://localhost:3100).
// CONTACT_RECIPIENT_EMAIL is where contact-form mail is delivered. The old
// code mailed the submitter's own address (open-relay-ish, audit 01 §7.7);
// the rebuild delivers to the configured company inbox instead and puts the
// submitter in Reply-To.

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export function mailPreviewDir(): string {
  return process.env.MAIL_PREVIEW_DIR || path.join(backendRoot, ".mail-preview");
}

export const isMailPreviewMode = () => !process.env.SMTP_HOST;

const appBaseUrl = () =>
  (process.env.APP_BASE_URL || "http://localhost:3100").replace(/\/+$/, "");

export const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

export interface MailResult {
  mode: "smtp" | "preview";
  previewFile?: string;
}

export async function sendMail(mail: OutgoingMail): Promise<MailResult> {
  const from =
    process.env.SMTP_FROM || process.env.SMTP_USER || "Cranfield Commonwealth Trust <no-reply@localhost>";

  if (isMailPreviewMode()) {
    const dir = mailPreviewDir();
    await mkdir(dir, { recursive: true });
    const slug = mail.subject.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48);
    const file = path.join(
      dir,
      `${new Date().toISOString().replace(/[:.]/g, "-")}-${randomBytes(3).toString("hex")}-${slug}.json`,
    );
    await writeFile(
      file,
      JSON.stringify(
        { preview: true, createdAt: new Date().toISOString(), from, ...mail },
        null,
        2,
      ),
      "utf8",
    );
    console.log(`[mail preview] ${mail.subject} -> ${mail.to} (${file})`);
    return { mode: "preview", previewFile: file };
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth:
      process.env.SMTP_USER || process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
  });
  await transporter.sendMail({ from, ...mail });
  return { mode: "smtp" };
}

export function activationLink(token: string): string {
  return `${appBaseUrl()}/set-password?token=${encodeURIComponent(token)}`;
}

export async function sendActivationEmail(
  user: { Email: string; DisplayName?: string | null; FirstName?: string | null },
  token: string,
  ttlSeconds: number,
): Promise<MailResult> {
  const link = activationLink(token);
  const name = user.DisplayName || user.FirstName || "there";
  const days = Math.max(1, Math.round(ttlSeconds / 86400));
  const subject = "Set your Cranfield Commonwealth Trust portal password";
  const text = [
    `Hello ${name},`,
    "",
    "An administrator has created your Cranfield Commonwealth Trust customer",
    "portal account. Set your password using the link below:",
    "",
    link,
    "",
    `The link works once and expires in ${days} day${days === 1 ? "" : "s"}.`,
    "If it has expired, ask your administrator to resend the activation email.",
    "If you were not expecting this email, you can ignore it.",
  ].join("\n");
  const html = [
    `<p>Hello ${escapeHtml(name)},</p>`,
    "<p>An administrator has created your Cranfield Commonwealth Trust customer",
    "portal account. Set your password using the link below:</p>",
    `<p><a href="${escapeHtml(link)}">Set your password</a></p>`,
    `<p>Or open this address in your browser:<br>${escapeHtml(link)}</p>`,
    `<p>The link works once and expires in ${days} day${days === 1 ? "" : "s"}.`,
    "If it has expired, ask your administrator to resend the activation email.",
    "If you were not expecting this email, you can ignore it.</p>",
  ].join("\n");
  return sendMail({ to: user.Email, subject, text, html });
}

export interface ContactMessage {
  Name: string;
  Email: string;
  Phone: string;
  Subject: string;
  Message: string;
  CompanyName: string;
}

export async function sendContactEmail(contact: ContactMessage): Promise<MailResult> {
  const to =
    process.env.CONTACT_RECIPIENT_EMAIL || process.env.SMTP_FROM || process.env.SMTP_USER || "";
  if (!to && !isMailPreviewMode()) {
    throw new Error("CONTACT_RECIPIENT_EMAIL is not configured");
  }
  const lines: Array<[string, string]> = [
    ["Name", contact.Name],
    ["Email", contact.Email],
    ["Phone", contact.Phone],
    ["Company", contact.CompanyName],
  ];
  const text = [
    "You have a new message from the contact form.",
    "",
    ...lines.map(([label, value]) => `${label}: ${value || "-"}`),
    "",
    contact.Message,
  ].join("\n");
  // All submitter values escaped (old code interpolated them raw — HTML
  // injection into the mailbox, audit 01 §7.7) and labels fixed (old HTML
  // labelled Phone/CompanyName as "Email:").
  const html = [
    "<p>You have a new message from the contact form.</p>",
    "<h3>Contact Details</h3>",
    "<ul>",
    ...lines.map(
      ([label, value]) => `<li>${label}: ${escapeHtml(value || "-")}</li>`,
    ),
    "</ul>",
    `<p>${escapeHtml(contact.Message).replaceAll("\n", "<br>")}</p>`,
  ].join("\n");
  return sendMail({
    to: to || "contact-preview@localhost",
    subject: contact.Subject,
    text,
    html,
    replyTo: contact.Email,
  });
}
