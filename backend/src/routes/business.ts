import { Router, type Request, type Response } from "express";
import { Contact } from "../models/index.js";
import { requireAuth } from "../middleware/auth.js";
import { newId } from "../lib/tokens.js";
import { sendContactEmail } from "../lib/mailer.js";
import { rateLimit } from "../lib/rateLimit.js";
import { featureMap } from "../lib/featureMap.js";

// Phase 3B: POST /business/sendEmail — old endpoint, same path and same
// Contact record (exact old fields on the existing `contacts` collection,
// write-only: the old system had no endpoint/UI reading contacts back, so
// none is added here either; admin reads them in the DB/hosting if needed).
//
// Auth scope decision: old route was JWT-guarded and the permission map
// allowed only `admin` (audit 01 §5/§1.26); the public website contact page
// had no form at all, so nothing public ever called it. The rebuild keeps
// it authenticated (unauthenticated = 401) but accepts any valid token —
// admin/customer, and since Phase 3C the `annonymous` website token, so
// the future website contact form can use this exact endpoint. The
// FeatureEndpointMap layer below additionally checks the token role
// (seeded row admin + documented supplement, lib/featureMap.ts). Abuse controls instead of a wide
// open relay: strict validation + length caps, per-IP rate limit, honeypot
// field, and delivery only to the configured CONTACT_RECIPIENT_EMAIL (old
// code mailed the submitter-supplied address — an open relay for anyone
// holding a token). The submitter address goes in Reply-To.
//
// The Contact row is saved BEFORE mailing (old code mailed first and did
// not await the save, so an SMTP failure lost the lead). If mailing fails
// the record still exists and the response says EmailDelivered: false.

export const businessRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LIMITS: Record<string, number> = {
  Name: 200,
  Email: 254,
  Phone: 50,
  Subject: 300,
  Message: 5000,
  CompanyName: 200,
};
// Old DTO required all six; Phone/CompanyName are optional here (a website
// contact form should not force a company name) — stored fields unchanged.
const REQUIRED = ["Name", "Email", "Subject", "Message"] as const;

const sendEmailLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

businessRouter.post(
  "/sendEmail",
  // requireAuth (not requireUserAuth): this is the ONE endpoint the
  // Phase 3C anonymous website token may use. The FeatureEndpointMap
  // layer then checks the role (seeded row: admin; supplement adds
  // customer/appuser/annonymous — see lib/featureMap.ts). Unauthenticated
  // requests still get 401.
  requireAuth,
  featureMap("business/sendemail"),
  sendEmailLimit,
  async (req: Request, res: Response) => {
    const body = req.body || {};

    // Honeypot: real forms render this hidden and empty; bots fill it.
    // Answer as if it worked, save/send nothing.
    if (String(body.Website || body.website || body.Honeypot || "").trim()) {
      return res.json({ IsSuccess: true, Data: { EmailDelivered: true } });
    }

    const contact: Record<string, string> = {};
    for (const field of Object.keys(LIMITS)) {
      const value = body[field];
      if (value != null && typeof value !== "string") {
        return res.status(400).json({ message: `${field} must be text` });
      }
      contact[field] = String(value || "").trim();
      if (contact[field].length > LIMITS[field]) {
        return res.status(400).json({ message: `${field} is too long` });
      }
    }
    for (const field of REQUIRED) {
      if (!contact[field]) {
        return res.status(400).json({ message: `${field} is required` });
      }
    }
    if (!EMAIL_RE.test(contact.Email)) {
      return res.status(400).json({ message: "Please enter correct email" });
    }
    // Header-injection guard for the Subject line.
    if (/[\r\n]/.test(contact.Subject)) {
      return res.status(400).json({ message: "Subject is not valid" });
    }

    const saved: any = await Contact.create({
      _id: newId(),
      Name: contact.Name,
      Email: contact.Email,
      Phone: contact.Phone,
      Subject: contact.Subject,
      Message: contact.Message,
      CompanyName: contact.CompanyName,
      RolesAllowedToRead: ["admin"],
      RolesAllowedToUpdate: ["admin"],
      RolesAllowedToWrite: ["admin"],
    });

    let emailDelivered = false;
    try {
      await sendContactEmail(contact as any);
      emailDelivered = true;
    } catch (err) {
      // Record is already saved; never leak SMTP internals (old code
      // returned the raw SMTP error in a 500).
      console.error("contact email failed:", err instanceof Error ? err.message : err);
    }

    return res.status(201).json({
      IsSuccess: true,
      Data: { ItemId: saved._id, EmailDelivered: emailDelivered },
    });
  },
);
