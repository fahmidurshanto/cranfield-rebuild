"use client";

// Admin side of portal messages (2026-12-30 client feature), shown on a
// customer's detail page: compose an email-like message, see the full
// record (sent / popup seen / deleted, including removed messages), and
// delete a message once e.g. payment is confirmed — deletion removes it
// from the customer portal but keeps the record here.

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiFetch, type ApiEnvelope, type PortalMessage } from "@/lib/api";
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Field,
  IconMail,
  IconPlus,
  IconTrash,
  Input,
  Modal,
  Skeleton,
  Textarea,
  useToast,
} from "@/components/ui";
import { formatMessageDate } from "./PortalMessages";

function statusLabel(message: PortalMessage): { text: string; classes: string } {
  const replyCount = message.Replies?.length || 0;
  if (!message.DeletedAt && replyCount > 0) {
    const unread = message.UnreadReplyCount || 0;
    return unread > 0
      ? {
          text: `New customer reply (${unread} unread)`,
          classes: "bg-red-600 text-white",
        }
      : {
          text: `Customer replied (${replyCount})`,
          classes: "bg-emerald-100 text-emerald-800",
        };
  }
  if (message.DeletedAt) {
    return { text: "Removed from customer portal", classes: "bg-slate-100 text-slate-600" };
  }
  if (message.PopupDismissedAt) {
    return { text: "Seen by customer · highlighted", classes: "bg-logo-blue-50 text-logo-blue-800 ring-1 ring-logo-blue-200 ring-inset" };
  }
  return { text: "Waiting for customer popup", classes: "bg-red-50 text-red-700" };
}

export default function AdminPortalMessages({
  userId,
  customerName,
}: {
  userId: string;
  customerName: string;
}) {
  const { toast } = useToast();
  // A bell notification links here with ?portalMessage=<id>: scroll
  // straight to that message's reply thread and highlight it, so the
  // admin lands on the reply itself, not the top of the page.
  const focusedMessageId = useSearchParams().get("portalMessage");
  const [highlightExpiredFor, setHighlightExpiredFor] = useState<string | null>(
    null,
  );
  const handledFocus = useRef<string | null>(null);
  const highlightedId =
    focusedMessageId &&
    highlightExpiredFor !== `${userId}:${focusedMessageId}`
      ? focusedMessageId
      : null;
  const [messages, setMessages] = useState<PortalMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PortalMessage | null>(null);
  const [deleting, setDeleting] = useState(false);


  // Opening this customer's page means the admin has seen the replies:
  // clear the top-bar bell for these threads (2026-12-31).
  const markRepliesSeen = useCallback(async (list: PortalMessage[]) => {
    const unseen = list.filter((m) => (m.UnreadReplyCount || 0) > 0);
    if (unseen.length === 0) return;
    await Promise.allSettled(
      unseen.map((m) =>
        apiFetch(`/portal-message/${m._id}/mark-replies-seen`, { method: "POST" }),
      ),
    );
    setMessages((current) =>
      current.map((m) =>
        unseen.some((u) => u._id === m._id)
          ? { ...m, AdminSeenReplyCount: m.Replies?.length || 0, UnreadReplyCount: 0 }
          : m,
      ),
    );
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<ApiEnvelope<PortalMessage[]>>(
        `/portal-message/by-user/${userId}`,
      );
      setMessages(res.Data || []);
      setError("");
      void markRepliesSeen(res.Data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Messages could not be loaded");
    } finally {
      setLoading(false);
    }
  }, [userId, markRepliesSeen]);

  useEffect(() => {
    let cancelled = false;
    apiFetch<ApiEnvelope<PortalMessage[]>>(`/portal-message/by-user/${userId}`)
      .then((res) => {
        if (!cancelled) {
          setMessages(res.Data || []);
          setError("");
          void markRepliesSeen(res.Data || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Messages could not be loaded");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, markRepliesSeen]);

  useEffect(() => {
    if (!focusedMessageId || loading) return;
    const focusKey = `${userId}:${focusedMessageId}`;
    if (handledFocus.current === focusKey) return;
    if (!messages.some((m) => m._id === focusedMessageId)) return;
    handledFocus.current = focusKey;
    const timer = window.setTimeout(() => {
      document
        .getElementById(`portal-message-${focusedMessageId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    const clear = window.setTimeout(
      () => setHighlightExpiredFor(focusKey),
      6000,
    );
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clear);
    };
  }, [focusedMessageId, loading, messages, userId]);

  // Customer replies appear without a manual reload.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      await apiFetch("/portal-message/create", {
        method: "POST",
        body: { UserId: userId, Subject: subject, Message: body },
      });
      setSubject("");
      setBody("");
      setComposeOpen(false);
      toast("success", `Message sent to ${customerName}'s portal.`);
      await refresh();
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Message could not be sent");
    } finally {
      setSending(false);
    }
  }

  async function remove() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/portal-message/${deleteTarget._id}`, { method: "DELETE" });
      toast("success", "Message removed from the customer portal. The record stays here.");
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Portal messages"
        description={`Messages sent to ${customerName}'s portal — full record, including removed ones`}
        action={
          <Button variant="gold" onClick={() => setComposeOpen(true)}>
            <IconPlus className="h-4.5 w-4.5" /> Send message
          </Button>
        }
      />
      <div className="px-5 py-5 sm:px-6">
        {loading ? (
          <div className="space-y-3" role="status" aria-label="Loading messages">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
          </div>
        ) : error ? (
          <p className="text-sm font-medium text-red-700">{error}</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-slate-500">
            No messages sent yet. Use “Send message” to write one — it will pop up in the
            customer&apos;s portal and stay highlighted there until you delete it.
          </p>
        ) : (
          <ul className="space-y-3">
            {messages.map((message) => {
              const status = statusLabel(message);
              return (
                <li
                  key={message._id}
                  id={`portal-message-${message._id}`}
                  className={`scroll-mt-32 rounded-2xl border px-4 py-4 transition-shadow duration-500 ${
                    message.DeletedAt
                      ? "border-slate-200 bg-slate-50/60"
                      : "border-logo-blue-200 bg-logo-blue-50/80"
                  } ${
                    highlightedId === message._id
                      ? "border-emerald-400 shadow-[0_0_0_4px_rgb(16_185_129/0.35)]"
                      : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-logo-blue-600 to-logo-blue-900 text-gold-300 shadow-[0_8px_20px_-8px_rgb(13_79_156/0.9)]">
                      <IconMail className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-[16px] font-bold tracking-tight break-words text-navy-950">
                        {message.Subject}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-wrap text-slate-700">
                        {message.Message}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
                        <span
                          className={`rounded-full px-2.5 py-1 font-bold ${status.classes}`}
                        >
                          {status.text}
                        </span>
                        <span>
                          Sent {formatMessageDate(message.CreatedAt)}
                          {message.CreatedByName ? ` by ${message.CreatedByName}` : ""}
                        </span>
                        {message.PopupDismissedAt && (
                          <span>Popup closed {formatMessageDate(message.PopupDismissedAt)}</span>
                        )}
                        {message.DeletedAt && (
                          <span>
                            Deleted {formatMessageDate(message.DeletedAt)}
                            {message.DeletedByName ? ` by ${message.DeletedByName}` : ""}
                          </span>
                        )}
                      </div>
                      {(message.Replies?.length || 0) > 0 && (
                        <ul
                          className={`mt-3 space-y-2 rounded-xl transition-shadow duration-500 ${
                            highlightedId === message._id
                              ? "shadow-[0_0_0_3px_rgb(16_185_129/0.45)]"
                              : ""
                          }`}
                          aria-label="Customer replies"
                        >
                          {message.Replies!.map((reply) => (
                            <li
                              key={reply._id}
                              className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5"
                            >
                              <p className="text-[11px] font-extrabold tracking-[0.12em] text-emerald-800 uppercase">
                                Reply from {reply.CreatedByName || customerName} ·{" "}
                                {formatMessageDate(reply.CreatedAt)}
                              </p>
                              <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-wrap text-slate-800">
                                {reply.Message}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    {!message.DeletedAt && (
                      <Button
                        variant="dangerGhost"
                        size="sm"
                        onClick={() => setDeleteTarget(message)}
                      >
                        <IconTrash className="h-4 w-4" /> Delete
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Modal
        open={composeOpen}
        onClose={() => !sending && setComposeOpen(false)}
        title="Send portal message"
        description={`To ${customerName} — pops up in their portal and stays highlighted until you delete it`}
        wide
      >
        <form onSubmit={send} className="space-y-4">
          <Field label="Subject" htmlFor="portal-message-subject">
            <Input
              id="portal-message-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={200}
              required
              placeholder="e.g. Payment request"
            />
          </Field>
          <Field
            label="Message"
            htmlFor="portal-message-body"
            hint="Plain text, written like an email. No real email is sent."
          >
            <Textarea
              id="portal-message-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={5000}
              required
              rows={8}
              placeholder={"Dear customer,\n\n…"}
            />
          </Field>
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={() => setComposeOpen(false)}
              disabled={sending}
            >
              Cancel
            </Button>
            <Button type="submit" variant="gold" loading={sending}>
              {sending ? "Sending…" : "Send message"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this message?"
        message={`“${deleteTarget?.Subject || ""}” will be removed from ${customerName}'s portal immediately. The record stays in this history.`}
        confirmLabel="Delete message"
        busy={deleting}
        onConfirm={remove}
        onClose={() => !deleting && setDeleteTarget(null)}
      />
    </Card>
  );
}
