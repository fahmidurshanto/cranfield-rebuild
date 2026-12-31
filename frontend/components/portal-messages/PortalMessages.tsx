"use client";

// Customer side of admin portal messages (2026-12-30 client feature).
// AppShell wraps every portal page in PortalMessagesProvider, so a new
// message pops up wherever the customer is. Polling every 5 seconds
// (paused while the tab is hidden, immediate on focus/route change) is
// the agreed "instant" mechanism at this scale — no websocket.
// Dismissing the popup records PopupDismissedAt only: the message stays
// highlighted (top-bar badge + dashboard banner) until an administrator
// deletes it, after which the next poll removes the highlight.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import type { SessionUser } from "@/lib/auth";
import { apiFetch, type ApiEnvelope, type PortalMessage } from "@/lib/api";
import { Button, IconBell, IconMail, Modal, Textarea, useToast } from "@/components/ui";

const POLL_MS = 5000;

interface PortalMessagesState {
  messages: PortalMessage[];
  openList: (messageId?: string) => void;
}

const PortalMessagesContext = createContext<PortalMessagesState>({
  messages: [],
  openList: () => undefined,
});

export function usePortalMessages() {
  return useContext(PortalMessagesContext);
}

export function formatMessageDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}


/** Reply thread + composer under one message (customer reply, 2026-12-31). */
function MessageThread({
  message,
  onReplied,
}: {
  message: PortalMessage;
  onReplied: () => void;
}) {
  const { toast } = useToast();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const replies = message.Replies || [];

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await apiFetch(`/portal-message/${message._id}/reply`, {
        method: "POST",
        body: { Message: text },
      });
      setDraft("");
      toast("success", "Reply sent. Our team will see it with this message.");
      onReplied();
    } catch (err) {
      toast("error", err instanceof Error ? err.message : "Reply could not be sent");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-4">
      {replies.length > 0 && (
        <ul className="space-y-2.5" aria-label="Your replies">
          {replies.map((reply) => (
            <li key={reply._id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-navy-900 px-4 py-3">
                <p className="text-[11px] font-extrabold tracking-[0.12em] text-gold-300 uppercase">
                  You · {formatMessageDate(reply.CreatedAt)}
                </p>
                <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap text-white">
                  {reply.Message}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={sendReply} className="mt-3.5">
        <label
          htmlFor={`portal-reply-${message._id}`}
          className="text-[13px] font-bold text-navy-950"
        >
          Reply to this message
        </label>
        <Textarea
          id={`portal-reply-${message._id}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={5000}
          rows={3}
          placeholder="Write your reply…"
          className="mt-1.5"
        />
        <div className="mt-2.5 flex justify-end">
          <Button type="submit" variant="gold" loading={sending} disabled={!draft.trim()}>
            {sending ? "Sending…" : "Send reply"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function PortalMessagesProvider({
  user,
  children,
}: {
  user: SessionUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { toast } = useToast();
  const isCustomer = !!user && !(user.Roles || []).includes("admin");
  const [messages, setMessages] = useState<PortalMessage[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const fetching = useRef(false);

  const refresh = useCallback(async () => {
    if (!isCustomer || fetching.current) return;
    fetching.current = true;
    try {
      const res = await apiFetch<ApiEnvelope<PortalMessage[]>>("/portal-message/mine");
      setMessages(res.Data || []);
    } catch {
      // A failed poll keeps the last known state; the next poll retries.
      // Session expiry is handled inside apiFetch (refresh / login).
    } finally {
      fetching.current = false;
    }
  }, [isCustomer]);

  // Initial load + every route change.
  useEffect(() => {
    if (!isCustomer) return;
    let cancelled = false;
    apiFetch<ApiEnvelope<PortalMessage[]>>("/portal-message/mine")
      .then((res) => {
        if (!cancelled) setMessages(res.Data || []);
      })
      .catch(() => {
        // Keep last known state; polling retries.
      });
    return () => {
      cancelled = true;
    };
  }, [isCustomer, pathname]);

  // 5-second polling while the tab is visible; immediate check when the
  // customer returns to the tab.
  useEffect(() => {
    if (!isCustomer) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [isCustomer, refresh]);

  const dismissPopup = useCallback(
    async (message: PortalMessage) => {
      // Optimistic: close now, highlight stays either way.
      setMessages((prev) =>
        prev.map((m) =>
          m._id === message._id
            ? { ...m, PopupDismissedAt: new Date().toISOString(), Status: "seen" as const }
            : m,
        ),
      );
      try {
        await apiFetch(`/portal-message/${message._id}/dismiss`, { method: "POST" });
      } catch {
        toast("error", "Could not save that you saw the message. It will pop up again.");
        void refresh();
      }
    },
    [refresh, toast],
  );

  const openList = useCallback((messageId?: string) => {
    setSelectedId(messageId ?? null);
    setListOpen(true);
  }, []);

  const state = useMemo<PortalMessagesState>(
    () => ({ messages, openList }),
    [messages, openList],
  );

  // Popup queue: oldest unseen message first, one at a time, and never
  // on top of the message list the customer deliberately opened.
  const popup = !listOpen
    ? messages.find((m) => !m.PopupDismissedAt && !m.DeletedAt)
    : undefined;
  const selected = messages.find((m) => m._id === selectedId) || null;

  return (
    <PortalMessagesContext.Provider value={state}>
      {children}

      {popup && (
        <Modal
          open
          onClose={() => void dismissPopup(popup)}
          title={popup.Subject}
          description={`Message from Cranfield Commonwealth Trust Limited · ${formatMessageDate(popup.CreatedAt)}`}
          wide
        >
          <div className="rounded-2xl border border-logo-blue-200 bg-logo-blue-50/80 px-5 py-4">
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-slate-800">
              {popup.Message}
            </p>
          </div>
          <MessageThread message={popup} onReplied={() => void refresh()} />
          <p className="mt-4 text-[13px] text-slate-500">
            Closing this popup does not remove the message — it stays highlighted in your
            portal until our team removes it.
          </p>
          <div className="mt-5 flex justify-end">
            <Button variant="gold" onClick={() => void dismissPopup(popup)}>
              Close
            </Button>
          </div>
        </Modal>
      )}

      <Modal
        open={listOpen}
        onClose={() => setListOpen(false)}
        title={selected ? selected.Subject : "Messages from Cranfield"}
        description={
          selected
            ? `Received ${formatMessageDate(selected.CreatedAt)}`
            : "Messages our team has sent to your portal"
        }
        wide
      >
        {selected ? (
          <div>
            <div className="rounded-2xl border border-logo-blue-200 bg-logo-blue-50/80 px-5 py-4">
              <p className="text-sm leading-relaxed whitespace-pre-wrap text-slate-800">
                {selected.Message}
              </p>
            </div>
            <MessageThread message={selected} onReplied={() => void refresh()} />
            <div className="mt-5 flex flex-wrap justify-between gap-2.5">
              <Button variant="secondary" onClick={() => setSelectedId(null)}>
                All messages
              </Button>
              <Button variant="gold" onClick={() => setListOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">No messages right now.</p>
        ) : (
          <ul className="space-y-2.5">
            {messages.map((message) => (
              <li key={message._id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(message._id)}
                  className="flex w-full cursor-pointer items-start gap-3 rounded-2xl border border-logo-blue-200 bg-logo-blue-50/80 px-4 py-3.5 text-left transition-colors hover:border-logo-blue-300 hover:bg-logo-blue-100/70"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-logo-blue-500 to-logo-blue-800 text-gold-300 shadow-[0_8px_20px_-8px_rgb(13_79_156/0.9)]">
                    <IconMail className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-navy-950">
                      {message.Subject}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-[13px] text-slate-600">
                      {message.Message}
                    </span>
                    <span className="mt-1 block text-xs text-slate-500">
                      {formatMessageDate(message.CreatedAt)}
                      {(message.Replies?.length || 0) > 0 &&
                        ` · ${message.Replies!.length} ${message.Replies!.length === 1 ? "reply" : "replies"} from you`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </PortalMessagesContext.Provider>
  );
}

/** Top-bar bell with the active-message count (customer portal only). */
export function PortalMessageBadge() {
  const { messages, openList } = usePortalMessages();
  const count = messages.length;
  return (
    <button
      type="button"
      onClick={() => openList()}
      aria-label={
        count === 0
          ? "Messages from Cranfield"
          : `Messages from Cranfield, ${count} highlighted`
      }
      className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-navy-800 transition-colors hover:border-logo-blue-400 hover:bg-logo-blue-50 hover:text-logo-blue-900"
    >
      <IconBell className="h-5 w-5" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-extrabold text-white ring-2 ring-white"
        >
          {count}
        </span>
      )}
    </button>
  );
}

/** Highlighted banner cards on the customer dashboard. */
export function PortalMessageBanners() {
  const { messages, openList } = usePortalMessages();
  if (messages.length === 0) return null;
  return (
    <div className="space-y-3" aria-label="Messages from Cranfield">
      {messages.map((message) => (
        <button
          key={message._id}
          type="button"
          onClick={() => openList(message._id)}
          className="flex w-full cursor-pointer items-start gap-4 rounded-2xl border-2 border-logo-blue-300 bg-logo-blue-50 px-5 py-4 text-left shadow-[inset_4px_0_0_var(--color-logo-blue-600)] transition-colors hover:bg-logo-blue-100/80"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-logo-blue-500 to-logo-blue-800 text-gold-300 shadow-[0_8px_20px_-8px_rgb(13_79_156/0.9)]">
            <IconMail className="h-5.5 w-5.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-extrabold tracking-[0.14em] text-logo-blue-700 uppercase">
              Message from Cranfield
            </span>
            <span className="mt-0.5 block truncate font-display text-lg font-bold tracking-tight text-navy-950">
              {message.Subject}
            </span>
            <span className="mt-0.5 line-clamp-2 block text-sm text-slate-600">
              {message.Message}
            </span>
            <span className="mt-1 block text-xs text-slate-500">
              {formatMessageDate(message.CreatedAt)} · Tap to read
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
