import { Router, type Request, type Response } from "express";
import { PortalMessage, User } from "../models/index.js";
import { requireUserAuth } from "../middleware/auth.js";
import { featureMap } from "../lib/featureMap.js";
import { rateLimit } from "../lib/rateLimit.js";
import { newId } from "../lib/tokens.js";

// Client-requested portal messages (2026-12-30): an administrator writes
// an email-like message (subject + plain-text body) for one customer. The
// customer sees it as a popup in their portal; dismissing the popup only
// records PopupDismissedAt — the message stays highlighted until an
// administrator deletes it (e.g. after payment is confirmed outside the
// system). Delete is a soft delete: the record remains in the database
// and in the admin history with who sent/dismissed/deleted it and when,
// but disappears from the customer portal immediately. No real email is
// sent by this feature. Existing collections are untouched; messages
// live in the new additive `portalmessages` collection.

export const portalMessageRouter = Router();
// Real accounts only: the anonymous website token is denied (403).
portalMessageRouter.use(requireUserAuth);

const isAdmin = (req: Request) => (req.auth?.Roles || []).includes("admin");

const MAX_SUBJECT_LENGTH = 200;
const MAX_MESSAGE_LENGTH = 5000;
const HISTORY_LIMIT = 100;

function serialize(message: any) {
  return {
    ItemId: message._id,
    _id: message._id,
    UserId: message.UserId,
    Subject: message.Subject,
    Message: message.Message,
    CreatedBy: message.CreatedBy ?? null,
    CreatedByName: message.CreatedByName ?? null,
    CreatedAt: message.CreatedAt ?? null,
    UpdatedAt: message.UpdatedAt ?? null,
    PopupDismissedAt: message.PopupDismissedAt ?? null,
    DeletedAt: message.DeletedAt ?? null,
    DeletedBy: message.DeletedBy ?? null,
    DeletedByName: message.DeletedByName ?? null,
    // Customer reply thread (2026-12-31), oldest first.
    Replies: (Array.isArray(message.Replies) ? message.Replies : []).map((r: any) => ({
      _id: r._id,
      Message: r.Message,
      CreatedBy: r.CreatedBy ?? null,
      CreatedByName: r.CreatedByName ?? null,
      CreatedAt: r.CreatedAt ?? null,
    })),
    LastReplyAt: message.LastReplyAt ?? null,
    AdminSeenReplyCount: message.AdminSeenReplyCount ?? 0,
    UnreadReplyCount: Math.max(
      0,
      (Array.isArray(message.Replies) ? message.Replies.length : 0) -
        (message.AdminSeenReplyCount ?? 0),
    ),
    // Derived status for the admin history / customer highlight.
    Status: message.DeletedAt
      ? "deleted"
      : message.PopupDismissedAt
        ? "seen"
        : "awaiting-popup",
  };
}

// Sending is an admin action; cap it per admin so a stuck client or a
// compromised session cannot flood a customer's portal.
const createLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 60,
  key: (req) => `portal-message-create:${req.auth?.UserId || req.ip || "unknown"}`,
});

// POST /portal-message/create — admin only.
portalMessageRouter.post(
  "/create",
  featureMap("portal-message/create"),
  createLimit,
  async (req: Request, res: Response) => {
    if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
    const body = req.body || {};
    const UserId = typeof body.UserId === "string" ? body.UserId.trim() : "";
    const Subject = typeof body.Subject === "string" ? body.Subject.trim() : "";
    const Message = typeof body.Message === "string" ? body.Message.trim() : "";
    if (!UserId) return res.status(400).json({ message: "UserId is required" });
    if (!Subject) return res.status(400).json({ message: "Subject is required" });
    if (Subject.length > MAX_SUBJECT_LENGTH) {
      return res
        .status(400)
        .json({ message: `Subject must be at most ${MAX_SUBJECT_LENGTH} characters` });
    }
    if (!Message) return res.status(400).json({ message: "Message is required" });
    if (Message.length > MAX_MESSAGE_LENGTH) {
      return res
        .status(400)
        .json({ message: `Message must be at most ${MAX_MESSAGE_LENGTH} characters` });
    }

    const target = await User.findOne({ _id: UserId }).lean<any>();
    if (!target) return res.status(404).json({ message: "User not found" });
    if (!(target.Roles || []).includes("customer")) {
      return res.status(400).json({ message: "Messages can only be sent to a customer" });
    }

    const now = new Date();
    const created: any = await PortalMessage.create({
      _id: newId(),
      UserId,
      Subject,
      Message,
      CreatedBy: req.auth!.UserId,
      CreatedByName: req.auth!.UserName || null,
      CreatedAt: now,
      UpdatedAt: now,
      PopupDismissedAt: null,
      DeletedAt: null,
      DeletedBy: null,
      DeletedByName: null,
      Replies: [],
      LastReplyAt: null,
      AdminSeenReplyCount: 0,
      AdminRepliesSeenAt: null,
    });
    return res.status(201).json({ IsSuccess: true, Data: serialize(created.toObject()) });
  },
);

// GET /portal-message/mine — the signed-in customer's active messages,
// oldest first so popups queue in the order they were sent. Deleted
// messages never appear here; dismissed ones stay (highlighted) until an
// administrator deletes them.
portalMessageRouter.get("/mine", featureMap("portal-message/mine"), async (req: Request, res: Response) => {
  const messages = await PortalMessage.find({
    UserId: req.auth!.UserId,
    DeletedAt: null,
  })
    .sort({ CreatedAt: 1, _id: 1 })
    .lean<any[]>();
  return res.json({
    IsSuccess: true,
    Data: messages.map(serialize),
    TotalCount: messages.length,
  });
});

// POST /portal-message/:id/dismiss — owner only. Records that the popup
// was closed; the message itself remains active/highlighted. Another
// customer's message is a 404 so its existence is not revealed.
portalMessageRouter.post(
  "/:id/dismiss",
  featureMap("portal-message/dismiss"),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const message: any = await PortalMessage.findOne({
      _id: id,
      UserId: req.auth!.UserId,
      DeletedAt: null,
    }).lean<any>();
    if (!message) return res.status(404).json({ message: "Message not found" });
    if (!message.PopupDismissedAt) {
      const now = new Date();
      await PortalMessage.updateOne(
        { _id: id, UserId: req.auth!.UserId, DeletedAt: null, PopupDismissedAt: null },
        { $set: { PopupDismissedAt: now, UpdatedAt: now } },
      );
      message.PopupDismissedAt = now;
      message.UpdatedAt = now;
    }
    return res.json({ IsSuccess: true, Data: serialize(message) });
  },
);


// POST /portal-message/:id/reply — owner only (2026-12-31). The customer
// replies inside the same message thread; the reply is embedded on the
// message so the admin history shows the conversation in one place.
// Replying does not dismiss the popup or remove the highlight — only an
// administrator deleting the message does that. Another customer's
// message (or a deleted one) is a 404.
const replyLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 60,
  key: (req) => `portal-message-reply:${req.auth?.UserId || req.ip || "unknown"}`,
});

portalMessageRouter.post(
  "/:id/reply",
  featureMap("portal-message/reply"),
  replyLimit,
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const Message =
      typeof req.body?.Message === "string" ? req.body.Message.trim() : "";
    if (!Message) return res.status(400).json({ message: "Message is required" });
    if (Message.length > MAX_MESSAGE_LENGTH) {
      return res
        .status(400)
        .json({ message: `Message must be at most ${MAX_MESSAGE_LENGTH} characters` });
    }
    const now = new Date();
    const reply = {
      _id: newId(),
      Message,
      CreatedBy: req.auth!.UserId,
      CreatedByName: req.auth!.UserName || null,
      CreatedAt: now,
    };
    const result = await PortalMessage.updateOne(
      { _id: id, UserId: req.auth!.UserId, DeletedAt: null },
      { $push: { Replies: reply }, $set: { LastReplyAt: now, UpdatedAt: now } },
    );
    if (!result.matchedCount) {
      return res.status(404).json({ message: "Message not found" });
    }
    const message: any = await PortalMessage.findOne({
      _id: id,
      UserId: req.auth!.UserId,
    }).lean<any>();
    return res.status(201).json({ IsSuccess: true, Data: serialize(message) });
  },
);


// GET /portal-message/admin-notifications — admin only (2026-12-31).
// Customer replies the admin has not seen yet, newest reply first, so
// the top-bar bell can notify wherever the admin currently is — not
// only inside that customer's detail page. A reply is unread while the
// thread holds more replies than AdminSeenReplyCount.
portalMessageRouter.get(
  "/admin-notifications",
  featureMap("portal-message/admin-notifications"),
  async (req: Request, res: Response) => {
    if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
    const candidates = await PortalMessage.find({
      DeletedAt: null,
      "Replies.0": { $exists: true },
    })
      .sort({ LastReplyAt: -1, _id: -1 })
      .limit(HISTORY_LIMIT)
      .lean<any[]>();
    const unread = candidates.filter(
      (m) => (m.Replies?.length || 0) > (m.AdminSeenReplyCount ?? 0),
    );
    const userIds = [...new Set(unread.map((m) => m.UserId))];
    const users = userIds.length
      ? await User.find({ _id: { $in: userIds } })
          .select({ DisplayName: 1, FirstName: 1, LastName: 1, Email: 1 })
          .lean<any[]>()
      : [];
    const nameById = new Map(
      users.map((u) => [
        u._id,
        u.DisplayName ||
          [u.FirstName, u.LastName].filter(Boolean).join(" ") ||
          u.Email ||
          null,
      ]),
    );
    const data = unread.map((m) => ({
      ...serialize(m),
      CustomerName: nameById.get(m.UserId) ?? null,
    }));
    return res.json({
      IsSuccess: true,
      Data: data,
      TotalCount: data.reduce((sum, m) => sum + m.UnreadReplyCount, 0),
    });
  },
);

// POST /portal-message/:id/mark-replies-seen — admin only. Opening the
// customer's page (or the notification) marks the current replies seen
// so the bell badge clears; a later reply raises it again.
portalMessageRouter.post(
  "/:id/mark-replies-seen",
  featureMap("portal-message/mark-replies-seen"),
  async (req: Request, res: Response) => {
    if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
    const id = String(req.params.id);
    const message: any = await PortalMessage.findOne({ _id: id }).lean<any>();
    if (!message) return res.status(404).json({ message: "Message not found" });
    const now = new Date();
    const seen = Array.isArray(message.Replies) ? message.Replies.length : 0;
    await PortalMessage.updateOne(
      { _id: id },
      { $set: { AdminSeenReplyCount: seen, AdminRepliesSeenAt: now, UpdatedAt: now } },
    );
    message.AdminSeenReplyCount = seen;
    message.AdminRepliesSeenAt = now;
    message.UpdatedAt = now;
    return res.json({ IsSuccess: true, Data: serialize(message) });
  },
);

// GET /portal-message/by-user/:userId — admin only. The full record for
// one customer, newest first, including soft-deleted messages, so the
// admin portal always shows what was sent, seen and removed.
portalMessageRouter.get(
  "/by-user/:userId",
  featureMap("portal-message/by-user"),
  async (req: Request, res: Response) => {
    if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
    const userId = String(req.params.userId);
    const query = { UserId: userId };
    const [messages, total] = await Promise.all([
      PortalMessage.find(query)
        .sort({ CreatedAt: -1, _id: -1 })
        .limit(HISTORY_LIMIT)
        .lean<any[]>(),
      PortalMessage.countDocuments(query),
    ]);
    return res.json({
      IsSuccess: true,
      Data: messages.map(serialize),
      TotalCount: total,
    });
  },
);

// DELETE /portal-message/:id — admin only, soft delete. The customer
// stops seeing the message immediately; the record stays for audit.
// Deleting an already-deleted message is a no-op success so a double
// click cannot error or rewrite the original deletion record.
portalMessageRouter.delete(
  "/:id",
  featureMap("portal-message/delete"),
  async (req: Request, res: Response) => {
    if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });
    const id = String(req.params.id);
    const message: any = await PortalMessage.findOne({ _id: id }).lean<any>();
    if (!message) return res.status(404).json({ message: "Message not found" });
    if (!message.DeletedAt) {
      const now = new Date();
      await PortalMessage.updateOne(
        { _id: id, DeletedAt: null },
        {
          $set: {
            DeletedAt: now,
            DeletedBy: req.auth!.UserId,
            DeletedByName: req.auth!.UserName || null,
            UpdatedAt: now,
          },
        },
      );
      message.DeletedAt = now;
      message.DeletedBy = req.auth!.UserId;
      message.DeletedByName = req.auth!.UserName || null;
      message.UpdatedAt = now;
    }
    return res.json({ IsSuccess: true, Data: serialize(message) });
  },
);
