"use client";

// Admin reply notifications (2026-12-31): a top-bar bell, visible on
// every portal page, for customer replies the admin has not seen yet.
// Before this, a reply only showed as a badge inside that customer's
// detail page, so an admin anywhere else was never notified. Polls
// every 10s (and on window focus); a rising unread count also raises a
// toast. Clicking a notification marks that thread seen and opens the
// customer's reply thread itself (scrolled to and highlighted on the
// customer's page), not just the top of that page.

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, type ApiEnvelope, type PortalMessage } from "@/lib/api";
import { IconBell, useToast } from "@/components/ui";
import { formatMessageDate } from "./PortalMessages";

export function AdminReplyNotifications() {
  const router = useRouter();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<PortalMessage[]>([]);
  const [open, setOpen] = useState(false);
  const previousUnread = useRef<number | null>(null);

  const unread = notifications.reduce(
    (sum, m) => sum + (m.UnreadReplyCount || 0),
    0,
  );

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<ApiEnvelope<PortalMessage[]>>(
        "/portal-message/admin-notifications",
      );
      const data = res.Data || [];
      const total = data.reduce((sum, m) => sum + (m.UnreadReplyCount || 0), 0);
      if (previousUnread.current !== null && total > previousUnread.current) {
        const latest = data[0];
        toast(
          "success",
          latest
            ? `New reply from ${latest.CustomerName || "a customer"} — “${latest.Subject}”`
            : "New customer reply received.",
        );
      }
      previousUnread.current = total;
      setNotifications(data);
    } catch {
      // Notification polling must never break the portal; the next
      // poll retries.
    }
  }, [toast]);

  // Initial load (inline fetch, same pattern as PortalMessagesProvider).
  useEffect(() => {
    let cancelled = false;
    apiFetch<ApiEnvelope<PortalMessage[]>>("/portal-message/admin-notifications")
      .then((res) => {
        if (cancelled) return;
        const data = res.Data || [];
        previousUnread.current = data.reduce(
          (sum, m) => sum + (m.UnreadReplyCount || 0),
          0,
        );
        setNotifications(data);
      })
      .catch(() => {
        // Polling below retries.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 10000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function openNotification(message: PortalMessage) {
    setOpen(false);
    setNotifications((current) => current.filter((m) => m._id !== message._id));
    previousUnread.current = Math.max(
      0,
      (previousUnread.current ?? unread) - (message.UnreadReplyCount || 0),
    );
    try {
      await apiFetch(`/portal-message/${message._id}/mark-replies-seen`, {
        method: "POST",
      });
    } catch {
      // Still navigate; opening the customer page marks it seen too.
    }
    router.push(
      `/users/${message.UserId}?portalMessage=${encodeURIComponent(message._id)}#portal-message-${message._id}`,
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={
          unread === 0
            ? "Customer reply notifications"
            : `Customer reply notifications, ${unread} unread`
        }
        aria-expanded={open}
        className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-navy-800 transition-colors hover:border-logo-blue-400 hover:bg-logo-blue-50 hover:text-logo-blue-900"
      >
        <IconBell className="h-5 w-5" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-extrabold text-white ring-2 ring-white"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default bg-navy-950/20"
          />
          <div
            role="dialog"
            aria-label="Customer reply notifications"
            className="animate-fade-in fixed top-24 right-4 z-50 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-logo-blue-200 bg-white shadow-lift sm:right-6"
          >
            <div className="border-b border-slate-100 bg-logo-blue-50 px-4 py-3">
              <p className="text-sm font-extrabold text-navy-950">
                Customer replies
              </p>
              <p className="text-xs text-slate-500">
                {unread === 0
                  ? "No unread replies"
                  : `${unread} unread ${unread === 1 ? "reply" : "replies"}`}
              </p>
            </div>
            {notifications.length === 0 ? (
              <p className="px-4 py-5 text-sm text-slate-500">
                When a customer replies to a portal message, it will appear
                here.
              </p>
            ) : (
              <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
                {notifications.map((message) => {
                  const latestReply =
                    message.Replies?.[message.Replies.length - 1];
                  return (
                    <li key={message._id}>
                      <button
                        type="button"
                        onClick={() => void openNotification(message)}
                        className="block w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-logo-blue-50"
                      >
                        <span className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-sm font-bold text-navy-950">
                            {message.CustomerName || "Customer"}
                          </span>
                          <span className="shrink-0 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-extrabold text-white">
                            {message.UnreadReplyCount} new
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs font-semibold text-logo-blue-700">
                          Re: {message.Subject}
                        </span>
                        {latestReply && (
                          <span className="mt-1 line-clamp-2 block text-sm text-slate-600">
                            {latestReply.Message}
                          </span>
                        )}
                        <span className="mt-1 block text-xs text-slate-400">
                          {formatMessageDate(message.LastReplyAt)} · Tap to open reply
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </>
  );
}
