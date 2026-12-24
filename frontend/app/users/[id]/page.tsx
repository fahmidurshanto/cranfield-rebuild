"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import { getUser } from "@/lib/auth";
import {
  apiFetch,
  type ApiEnvelope,
  type PropertyItem,
  type UserRecord,
} from "@/lib/api";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  EmbeddedListEditor,
  EmptyState,
  Field,
  IconArrowLeft,
  IconCheck,
  IconFile,
  IconFolder,
  IconShield,
  IconTrash,
  IconUser,
  Input,
  PageHeader,
  RoleBadges,
  Skeleton,
  StatusBadge,
  useToast,
} from "@/components/ui";

const CORE_FIELDS = [
  ["FirstName", "First name", "text"],
  ["LastName", "Last name", "text"],
  ["DisplayName", "Display name", "text"],
  ["Email", "Email", "email"],
  ["Phone", "Phone", "tel"],
  ["DateOfBirth", "Date of birth", "date"],
  ["NRIC", "NRIC", "text"],
  ["NameOfCompany", "Company", "text"],
  ["Address", "Address", "text"],
  ["Nationality", "Nationality", "text"],
] as const;

const TRUST_FIELDS = [
  ["CBC", "CBC"],
  ["Finance", "Finance"],
  ["CapitalGainTax", "Capital gain tax"],
  ["StampFees", "Stamp fees"],
  ["AntiMoneyLaundering", "Anti money laundering"],
  ["Abritration", "Abritration"],
  ["SecurityDeposit", "Security deposit"],
  ["OffStoreFees", "Off store fees"],
  ["ReleaseForm", "Release form"],
  ["ConveyanceFee", "Conveyance fee"],
  ["AuditingReport", "Auditing report"],
  ["Cessation", "Cessation"],
  ["OrientalTravel", "Oriental travel"],
  ["VivaLeConciergeClub", "Viva Le Concierge Club"],
  ["Nixdax", "Nixdax"],
] as const;

// Embedded Property lists, edited exactly as in the old admin dialogs:
// finance = name + USD amount, service = name + value, entities = name +
// active toggle. Admin edits; the customer sees their own lists read-only.
const LISTS = [
  {
    key: "FinancialSummaryList",
    title: "Financial summary",
    kind: "amount",
    description: "Field name and USD amount for each entry",
  },
  {
    key: "ServiceAnalysisList",
    title: "Service analysis",
    kind: "value",
    description: "Field name and value for each entry",
  },
  {
    key: "PrimaryEntityList",
    title: "Primary entities",
    kind: "entity",
    description: "Primary entities and whether each is active",
  },
  {
    key: "ThirdPartyEntityList",
    title: "3rd-party entities / marketing agents",
    kind: "entity",
    description: "Third-party entities / marketing agents and whether each is active",
  },
] as const;

function DetailSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading customer">
      <Skeleton className="h-36 rounded-3xl" />
      <Skeleton className="h-80 rounded-2xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-44 rounded-2xl" />
      </div>
    </div>
  );
}

export default function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const me = getUser();
  const isAdmin = (me?.Roles || []).includes("admin");
  const isSelf = me?.id === id;
  const { toast } = useToast();
  const [user, setUser] = useState<UserRecord | null>(null);
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiFetch<ApiEnvelope<UserRecord>>(`/user/getById/${id}`)
      .then((data) => {
        if (cancelled) return;
        const u = data.Data as UserRecord;
        setUser(u);
        const next: Record<string, string | boolean> = {};
        for (const [key] of [...CORE_FIELDS, ...TRUST_FIELDS]) {
          let v: string | boolean = (u[key] as string | boolean | null | undefined) ?? "";
          if (key === "DateOfBirth" && v) v = String(v).slice(0, 10);
          next[key] = v;
        }
        next.Active = Boolean(u.Active);
        setForm(next);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load customer");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload: Record<string, unknown> = { ItemId: id };
      for (const [key] of CORE_FIELDS) payload[key] = form[key] ?? "";
      if (isAdmin) {
        for (const [key] of TRUST_FIELDS) {
          payload[key] =
            key === "Finance" ? (form[key] === "" ? null : Number(form[key])) : (form[key] ?? "");
        }
        payload.Active = Boolean(form.Active);
      }
      if (password) payload.Password = password;
      const data = await apiFetch<ApiEnvelope<UserRecord>>("/user/update", {
        method: "POST",
        body: payload,
      });
      setUser(data.Data);
      setPassword("");
      toast("success", "Saved. Embedded and unknown existing fields were preserved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
      toast("error", err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  // Each embedded list saves on its own (old dialogs were section-scoped);
  // the profile save above never sends the lists, so it cannot wipe them.
  async function saveEmbedded(
    key: (typeof LISTS)[number]["key"],
    title: string,
    rows: PropertyItem[],
  ) {
    const data = await apiFetch<ApiEnvelope<UserRecord>>("/user/update", {
      method: "POST",
      body: { ItemId: id, [key]: rows },
    });
    setUser(data.Data);
    toast("success", `${title} saved.`);
  }

  async function resendActivation() {
    setResending(true);
    setError("");
    try {
      await apiFetch("/user/resendActivation", {
        method: "POST",
        body: { ItemId: id },
      });
      toast("success", `Activation email resent to ${user?.Email}. The previous link no longer works.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Resend failed";
      setError(message);
      toast("error", message);
    } finally {
      setResending(false);
    }
  }

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      await apiFetch("/user/delete", { method: "POST", body: { ItemId: id } });
      toast("success", `Deleted ${user?.DisplayName || user?.Email || "customer"}.`);
      router.replace("/users");
    } catch (err) {
      setConfirmDelete(false);
      setError(err instanceof Error ? err.message : "Delete failed");
      setDeleting(false);
    }
  }

  const displayName = user?.DisplayName || user?.Email || "Customer";

  return (
    <AppShell>
      <div className="stagger space-y-6">
        <PageHeader
          eyebrow={isSelf && !isAdmin ? "My account" : "Customers"}
          title={loading ? "Customer" : isSelf && !isAdmin ? "My profile" : "Customer profile"}
          description={
            isSelf && !isAdmin
              ? "Your details, exactly as held on your existing record."
              : "Customer record on the existing users collection."
          }
          actions={
            <ButtonLink href={isAdmin ? "/users" : "/documents"} variant="secondary">
              <IconArrowLeft className="h-4.5 w-4.5" />
              {isAdmin ? "Back to customers" : "Back to documents"}
            </ButtonLink>
          }
        />

        {error && <Alert>{error}</Alert>}
        {loading && <DetailSkeleton />}

        {!loading && !user && !error && (
          <Card>
            <EmptyState
              icon={<IconUser className="h-7 w-7" />}
              title="Customer not found"
              description="This record may have been removed, or you may not have access to it."
              action={
                <ButtonLink href={isAdmin ? "/users" : "/documents"}>
                  {isAdmin ? "Back to customers" : "Go to documents"}
                </ButtonLink>
              }
            />
          </Card>
        )}

        {user && (
          <>
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 shadow-lift">
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    "radial-gradient(420px 220px at 92% -30%, rgb(199 156 61 / 0.35), transparent 65%), radial-gradient(360px 240px at -10% 120%, rgb(55 93 136 / 0.45), transparent 65%)",
                }}
              />
              <div className="relative flex flex-wrap items-center gap-5 px-6 py-6 sm:px-8">
                <Avatar name={displayName} email={user.Email} size="lg" className="ring-white/25" />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-2xl font-bold tracking-tight text-white">
                    {displayName}
                  </h2>
                  <p className="mt-0.5 truncate text-sm text-navy-200">
                    {[user.Email, user.Phone, user.NameOfCompany].filter(Boolean).join(" · ") || "—"}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {user.ActivationPending ? (
                      <Badge tone="gold" dot>
                        Pending activation
                      </Badge>
                    ) : (
                      <StatusBadge active={user.Active} />
                    )}
                    <RoleBadges roles={user.Roles} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <ButtonLink href={`/documents?userId=${id}`} variant="gold">
                    <IconFolder className="h-4.5 w-4.5" /> Documents
                  </ButtonLink>
                  {isAdmin && !isSelf && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 px-4 text-sm font-semibold text-red-200 transition-all duration-200 hover:border-red-300/60 hover:bg-red-500/10 hover:text-red-100"
                    >
                      <IconTrash className="h-4.5 w-4.5" /> Delete
                    </button>
                  )}
                </div>
              </div>
            </section>

            {isAdmin && user.ActivationPending && (
              <Card>
                <div className="flex flex-wrap items-center gap-4 px-5 py-5 sm:px-6">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-bold text-navy-950">
                      Waiting for the customer to set a password
                    </h3>
                    <p className="mt-0.5 text-sm text-slate-500">
                      This account cannot sign in yet. The activation email
                      link works once and expires after 10 days. Resending
                      sends a fresh link and cancels the previous one.
                    </p>
                  </div>
                  <Button
                    variant="gold"
                    loading={resending}
                    onClick={() => void resendActivation()}
                  >
                    {!resending && <IconShield className="h-4.5 w-4.5" />}
                    {resending ? "Sending…" : "Resend activation email"}
                  </Button>
                </div>
              </Card>
            )}

            <form onSubmit={save} className="space-y-6">
              <Card>
                <CardHeader
                  title={isSelf && !isAdmin ? "My details" : "Customer details"}
                  description="Core contact and identity fields"
                  action={<IconUser className="h-5 w-5 text-navy-300" />}
                />
                <div className="grid gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
                  {CORE_FIELDS.map(([key, label, type]) => (
                    <Field key={key} label={label} htmlFor={`f-${key}`}>
                      <Input
                        id={`f-${key}`}
                        type={type}
                        autoComplete={key === "Email" ? "email" : key === "Phone" ? "tel" : undefined}
                        value={String(form[key] ?? "")}
                        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                      />
                    </Field>
                  ))}
                  <Field
                    label="New password"
                    htmlFor="f-password"
                    hint="Leave blank to keep the current password."
                  >
                    <Input
                      id="f-password"
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                  </Field>
                  {isAdmin && (
                    <Checkbox
                      label="Active — can sign in"
                      checked={Boolean(form.Active)}
                      onChange={(e) => setForm({ ...form, Active: e.target.checked })}
                      className="self-end pb-1"
                    />
                  )}
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Trust & finance fields"
                  description={
                    isAdmin
                      ? "Managed by Cranfield administrators"
                      : "Managed by your Cranfield administrator — read only for you"
                  }
                  action={<IconShield className="h-5 w-5 text-navy-300" />}
                />
                <div className="grid gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
                  {TRUST_FIELDS.map(([key, label]) => (
                    <Field key={key} label={label} htmlFor={`f-${key}`}>
                      <Input
                        id={`f-${key}`}
                        type={key === "Finance" ? "number" : "text"}
                        value={String(form[key] ?? "")}
                        disabled={!isAdmin}
                        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                      />
                    </Field>
                  ))}
                </div>
              </Card>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-card">
                <p className="flex items-center gap-2 text-[13px] text-slate-500">
                  <IconFile className="h-4 w-4 text-gold-600" />
                  Profile save leaves the embedded lists below untouched — each list saves separately.
                </p>
                <Button type="submit" loading={busy} size="lg">
                  {!busy && <IconCheck className="h-4.5 w-4.5" />}
                  {busy ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>

            <div data-embedded-lists className="grid items-start gap-4 lg:grid-cols-2">
              {LISTS.map((list) => (
                <EmbeddedListEditor
                  key={`${id}-${list.key}`}
                  title={list.title}
                  kind={list.kind}
                  description={
                    isAdmin
                      ? list.description
                      : "Managed by your Cranfield administrator — read only for you"
                  }
                  items={user[list.key] as PropertyItem[] | undefined}
                  editable={isAdmin}
                  onSave={(rows) => saveEmbedded(list.key, list.title, rows)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete customer?"
        message={`Delete ${displayName} (${user?.Email || "no email"})? This removes the user record. Documents are not deleted automatically.`}
        confirmLabel="Delete customer"
        busy={deleting}
        onConfirm={remove}
        onClose={() => !deleting && setConfirmDelete(false)}
      />
    </AppShell>
  );
}
