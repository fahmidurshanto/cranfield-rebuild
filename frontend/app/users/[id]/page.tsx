"use client";

import { Suspense, use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import AdminPortalMessages from "@/components/portal-messages/AdminPortalMessages";
import TrustComplianceFields, {
  financialSummaryRowsFromUser,
  serializeDynamicFields,
  trustFieldsFromUser,
  type DynamicFieldRow,
} from "@/components/portal/trust-finance-fields";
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
  IconUsers,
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
  ["NRIC", "NRIC", "text"],
  ["Address", "Address", "text"],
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
    accent: "gold",
  },
  {
    key: "ServiceAnalysisList",
    title: "Service analysis",
    kind: "value",
    description: "Field name and value for each entry",
    accent: "teal",
  },
  {
    key: "PrimaryEntityList",
    title: "Primary entities",
    kind: "entity",
    description: "Primary entities and whether each is active",
    accent: "emerald",
  },
  {
    key: "ThirdPartyEntityList",
    title: "3rd-party entities / marketing agents",
    kind: "entity",
    description: "Third-party entities / marketing agents and whether each is active",
    accent: "violet",
  },
] as const;



// Blank added rows are dropped on save; a value without a field name, or
// two fields with the same name in one section, is an error the admin
// fixes before anything is stored.
function cleanDynamicRows(
  rows: DynamicFieldRow[],
  section: string,
): { rows: DynamicFieldRow[] } | { error: string } {
  const cleaned = rows.filter((row) => row.label.trim() || row.value.trim());
  const seen = new Set<string>();
  for (const row of cleaned) {
    const label = row.label.trim();
    if (!label) return { error: `Every ${section} field needs a field name.` };
    const key = label.toLowerCase();
    if (seen.has(key)) {
      return { error: `${section} already has a field named "${label}".` };
    }
    seen.add(key);
  }
  return { rows: cleaned };
}

function formatPasswordChangedAt(value: string | null | undefined): string {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not recorded" : date.toLocaleString();
}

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
  const [trustFields, setTrustFields] = useState<DynamicFieldRow[]>([]);
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiFetch<ApiEnvelope<UserRecord>>(`/user/getById/${id}`)
      .then((data) => {
        if (cancelled) return;
        const u = data.Data as UserRecord;
        setUser(u);
        const next: Record<string, string | boolean> = {};
        for (const [key] of CORE_FIELDS) {
          const v: string | boolean = (u[key] as string | boolean | null | undefined) ?? "";
          next[key] = v;
        }
        next.CustomerUserId = u.CustomerUserId ?? "";
        next.Active = Boolean(u.Active);
        setForm(next);
        setTrustFields(trustFieldsFromUser(u));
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
    let cleanedTrust = trustFields;
    if (isAdmin) {
      const trust = cleanDynamicRows(trustFields, "Trust & compliance");
      if ("error" in trust) {
        setError(trust.error);
        return;
      }
      cleanedTrust = trust.rows;
    }
    setBusy(true);
    setError("");
    try {
      const payload: Record<string, unknown> = { ItemId: id };
      for (const [key] of CORE_FIELDS) payload[key] = form[key] ?? "";
      if (isAdmin) {
        // The complete trust field set: fields the admin removed are
        // absent here, added fields are new rows. The backend keeps
        // the legacy fixed fields in sync from these. Finance amounts
        // are not sent here — Financial summary below is their only
        // home, and stored legacy membership amounts stay untouched.
        payload.TrustComplianceList = serializeDynamicFields(cleanedTrust);
        // Admin-assigned User ID: only an admin sends it, so a customer
        // save never carries (or can change) their own User ID.
        payload.CustomerUserId = form.CustomerUserId ?? "";
        payload.Active = Boolean(form.Active);
      }
      // Admin reset only. A customer changes their own password in the
      // Change password section below, which verifies the current one.
      if (isAdmin && password) payload.Password = password;
      const data = await apiFetch<ApiEnvelope<UserRecord>>("/user/update", {
        method: "POST",
        body: payload,
      });
      setUser(data.Data);
      if (isAdmin) {
        setTrustFields(trustFieldsFromUser(data.Data));
      }
      setPassword("");
      toast("success", "Saved. Embedded and unknown existing fields were preserved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
      toast("error", err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError("");
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    setChangingPassword(true);
    try {
      const data = await apiFetch<ApiEnvelope<UserRecord>>("/user/change-password", {
        method: "POST",
        body: {
          CurrentPassword: currentPassword,
          NewPassword: newPassword,
          ConfirmPassword: confirmPassword,
        },
      });
      setUser(data.Data);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast("success", "Password changed. Use the new password next time you sign in.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Password change failed";
      setPasswordError(message);
      toast("error", message);
    } finally {
      setChangingPassword(false);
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
    <AppShell
      compactHero
      hero={
        <PageHeader
          tone="hero"
          eyebrow={isSelf && !isAdmin ? "My account" : "Customers"}
          title={loading ? "Customer" : isSelf && !isAdmin ? "My profile" : "Customer profile"}
          description={
            isSelf && !isAdmin
              ? "Your details, exactly as held on your existing record."
              : "Customer record on the existing users collection."
          }
          actions={
            <ButtonLink href={isAdmin ? "/users" : "/dashboard"} variant="secondary">
              <IconArrowLeft className="h-4.5 w-4.5 text-logo-blue-600" />
              {isAdmin ? "Back to customers" : "Back to dashboard"}
            </ButtonLink>
          }
        />
      }
    >
      <div className="stagger space-y-6">

        {error && <Alert>{error}</Alert>}
        {loading && <DetailSkeleton />}

        {!loading && !user && !error && (
          <Card>
            <EmptyState
              icon={<IconUser className="h-7 w-7" />}
              title="Customer not found"
              description="This record may have been removed, or you may not have access to it."
              action={
                <ButtonLink href={isAdmin ? "/users" : "/dashboard"} variant="gold">
                  {isAdmin ? "Back to customers" : "Go to dashboard"}
                </ButtonLink>
              }
            />
          </Card>
        )}

        {user && (
          <>
            <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-card">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-logo-blue-600 via-logo-blue-400 to-gold-400"
              />
              <div className="relative flex flex-wrap items-center gap-5 px-6 py-6 sm:px-8">
                <Avatar name={displayName} email={user.Email} size="lg" className="ring-logo-blue-200" />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-2xl font-bold tracking-tight text-navy-950">
                    {displayName}
                  </h2>
                  <p className="mt-0.5 truncate text-sm text-slate-500">
                    {[
                      user.CustomerUserId ? `User ID: ${user.CustomerUserId}` : "",
                      user.Email,
                      user.Phone,
                      user.NameOfCompany,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <StatusBadge active={user.Active} />
                    <RoleBadges roles={user.Roles} />
                  </div>
                </div>
                <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
                  <ButtonLink href={`/users/${id}/document`} variant="gold">
                    <IconFolder className="h-4.5 w-4.5" /> Documents
                  </ButtonLink>
                  {isAdmin && !isSelf && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 transition-all duration-200 hover:border-red-300 hover:bg-red-50"
                    >
                      <IconTrash className="h-4.5 w-4.5" /> Delete
                    </button>
                  )}
                </div>
              </div>
            </section>

            <form onSubmit={save} autoComplete="off" className="space-y-6">
              <Card className="group/details relative overflow-hidden transition-shadow duration-300 hover:shadow-lift">
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-logo-blue-700 via-logo-blue-400 to-gold-400"
                />
                <CardHeader
                  title={isSelf && !isAdmin ? "My details" : "Customer details"}
                  description="Core contact and identity fields"
                  className="bg-gradient-to-r from-logo-blue-50 via-white to-gold-100/30"
                  action={
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-logo-blue-500 to-logo-blue-800 text-gold-300 shadow-[0_8px_20px_-8px_rgb(13_79_156/0.9)] transition-transform duration-300 group-hover/details:scale-105">
                      <IconUser className="h-5 w-5" />
                    </span>
                  }
                />
                <div className="grid gap-3.5 bg-gradient-to-br from-white via-white to-navy-50/50 px-5 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
                  {CORE_FIELDS.map(([key, label, type]) => (
                    <Field
                      key={key}
                      label={label}
                      htmlFor={`f-${key}`}
                      className="rounded-2xl border border-slate-200/80 bg-white/80 p-3 shadow-sm transition-all duration-200 hover:border-logo-blue-300 hover:bg-logo-blue-50/70 [&>label]:text-[11px] [&>label]:font-bold [&>label]:tracking-[0.12em] [&>label]:text-logo-blue-700 [&>label]:uppercase"
                    >
                      <Input
                        id={`f-${key}`}
                        type={type}
                        autoComplete="off"
                        value={String(form[key] ?? "")}
                        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                      />
                    </Field>
                  ))}
                  {isAdmin ? (
                    <Field
                      label="User ID"
                      htmlFor="f-CustomerUserId"
                      hint="Optional, but must be unique — no spaces. Only administrators can change it."
                      className="rounded-2xl border border-slate-200/80 bg-white/80 p-3 shadow-sm transition-all duration-200 hover:border-logo-blue-300 hover:bg-logo-blue-50/70 [&>label]:text-[11px] [&>label]:font-bold [&>label]:tracking-[0.12em] [&>label]:text-logo-blue-700 [&>label]:uppercase"
                    >
                      <Input
                        id="f-CustomerUserId"
                        type="text"
                        autoComplete="off"
                        value={String(form.CustomerUserId ?? "")}
                        onChange={(e) =>
                          setForm({ ...form, CustomerUserId: e.target.value })
                        }
                      />
                    </Field>
                  ) : (
                    user.CustomerUserId && (
                      <Field
                        label="User ID"
                        htmlFor="f-CustomerUserId"
                        className="rounded-2xl border border-slate-200/80 bg-white/80 p-3 shadow-sm transition-all duration-200 hover:border-logo-blue-300 hover:bg-logo-blue-50/70 [&>label]:text-[11px] [&>label]:font-bold [&>label]:tracking-[0.12em] [&>label]:text-logo-blue-700 [&>label]:uppercase"
                      >
                        <Input
                          id="f-CustomerUserId"
                          type="text"
                          value={user.CustomerUserId}
                          readOnly
                          aria-readonly="true"
                        />
                      </Field>
                    )
                  )}
                  {isAdmin && (
                    <>
                      <Field
                        label="Reset password"
                        htmlFor="f-password"
                        hint="Leave blank to keep the current password; type a new one (min 8) and save to reset it. The current password is never shown."
                        className="rounded-2xl border border-slate-200/80 bg-white/80 p-3 shadow-sm transition-all duration-200 hover:border-logo-blue-300 hover:bg-logo-blue-50/70 [&>label]:text-[11px] [&>label]:font-bold [&>label]:tracking-[0.12em] [&>label]:text-logo-blue-700 [&>label]:uppercase"
                      >
                        <Input
                          id="f-password"
                          name="customer-password"
                          type="password"
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                        />
                      </Field>
                      <Field
                        label="Password last changed"
                        htmlFor="f-password-changed"
                        className="rounded-2xl border border-slate-200/80 bg-white/80 p-3 shadow-sm transition-all duration-200 hover:border-logo-blue-300 hover:bg-logo-blue-50/70 [&>label]:text-[11px] [&>label]:font-bold [&>label]:tracking-[0.12em] [&>label]:text-logo-blue-700 [&>label]:uppercase"
                      >
                        <Input
                          id="f-password-changed"
                          type="text"
                          value={formatPasswordChangedAt(user.PasswordChangedAt)}
                          readOnly
                          aria-readonly="true"
                        />
                      </Field>
                    </>
                  )}
                  {isAdmin && (
                    <Checkbox
                      label="Active — can sign in"
                      checked={Boolean(form.Active)}
                      onChange={(e) => setForm({ ...form, Active: e.target.checked })}
                      className="self-end rounded-2xl border border-emerald-200/80 bg-emerald-50/60 px-3 py-1 shadow-sm transition-all duration-200 hover:border-emerald-300"
                    />
                  )}
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Trust & compliance status"
                  description={
                    isAdmin
                      ? "Managed by Cranfield administrators"
                      : "Managed by your Cranfield administrator — read only for you"
                  }
                  action={
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-logo-blue-50 text-logo-blue-700 ring-1 ring-logo-blue-100 ring-inset">
                      <IconShield className="h-5 w-5" />
                    </span>
                  }
                />
                <TrustComplianceFields
                  trustFields={trustFields}
                  onTrustFieldsChange={setTrustFields}
                  isAdmin={isAdmin}
                />
              </Card>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-logo-blue-200 bg-logo-blue-50/60 px-5 py-3.5 shadow-[inset_3px_0_0_var(--color-logo-blue-600)]">
                <p className="flex items-center gap-2 text-[13px] text-slate-500">
                  <IconFile className="h-4 w-4 text-logo-blue-600" />
                  Profile save leaves the embedded lists below untouched — each list saves separately.
                </p>
                <Button type="submit" variant="gold" loading={busy} size="lg">
                  {!busy && <IconCheck className="h-4.5 w-4.5" />}
                  {busy ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>

            {isSelf && !isAdmin && (
              <Card>
                <CardHeader
                  title="Change password"
                  description={`Password last changed: ${formatPasswordChangedAt(user.PasswordChangedAt)}`}
                  action={
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-logo-blue-50 text-logo-blue-700 ring-1 ring-logo-blue-100 ring-inset">
                      <IconShield className="h-5 w-5" />
                    </span>
                  }
                />
                <form onSubmit={changePassword} autoComplete="off" className="px-5 py-5 sm:px-6">
                  {passwordError && (
                    <div className="mb-4">
                      <Alert>{passwordError}</Alert>
                    </div>
                  )}
                  <div className="grid gap-3.5 sm:grid-cols-3">
                    <Field label="Current password" htmlFor="pw-current">
                      <Input
                        id="pw-current"
                        type="password"
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                      />
                    </Field>
                    <Field label="New password" htmlFor="pw-new" hint="At least 8 characters.">
                      <Input
                        id="pw-new"
                        type="password"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                      />
                    </Field>
                    <Field label="Confirm new password" htmlFor="pw-confirm">
                      <Input
                        id="pw-confirm"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                      />
                    </Field>
                  </div>
                  <div className="mt-4 flex justify-end">
                    <Button type="submit" variant="gold" loading={changingPassword}>
                      {!changingPassword && <IconCheck className="h-4.5 w-4.5" />}
                      {changingPassword ? "Changing…" : "Change password"}
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            {isAdmin && (user.Roles || []).includes("customer") && (
              <Suspense fallback={null}>
                <AdminPortalMessages userId={id} customerName={displayName} />
              </Suspense>
            )}

            <div
              data-embedded-lists
              className={
                isAdmin
                  ? "grid items-start gap-4 lg:grid-cols-2"
                  : // Customer: every section one after another on the
                    // single all-details page, in reading order.
                    "grid items-start gap-4"
              }
            >
              {(isAdmin
                ? LISTS
                : [
                    LISTS[0], // Financial summary
                    LISTS[2], // Primary entities
                    LISTS[3], // 3rd-party entities / marketing agents
                    LISTS[1], // Service analysis
                  ]
              ).map((list) => (
                <EmbeddedListEditor
                  key={`${id}-${list.key}`}
                  title={list.title}
                  kind={list.kind}
                  accent={list.accent}
                  icon={
                    list.key === "ServiceAnalysisList" ? (
                      <IconFile className="h-5 w-5" />
                    ) : list.key === "PrimaryEntityList" ? (
                      <IconShield className="h-5 w-5" />
                    ) : list.key === "ThirdPartyEntityList" ? (
                      <IconUsers className="h-5 w-5" />
                    ) : (
                      <IconFolder className="h-5 w-5" />
                    )
                  }
                  description={
                    isAdmin
                      ? list.description
                      : "Managed by your Cranfield administrator — read only for you"
                  }
                  items={
                    list.key === "FinancialSummaryList"
                      ? // Single finance-amounts place (old-portal style);
                        // legacy-only membership amounts surface here as
                        // rows instead of a duplicate Membership block.
                        financialSummaryRowsFromUser(user)
                      : (user[list.key] as PropertyItem[] | undefined)
                  }
                  editable={isAdmin}
                  onSave={(rows) => saveEmbedded(list.key, list.title, rows)}
                />
              ))}
            </div>

            {!isAdmin && (
              <Card>
                <CardHeader
                  title="Documents"
                  description="Your documents held by Cranfield Commonwealth Trust Limited"
                  action={
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-logo-blue-50 text-logo-blue-700 ring-1 ring-logo-blue-100 ring-inset">
                      <IconFolder className="h-5 w-5" />
                    </span>
                  }
                />
                <div className="px-5 py-5 sm:px-6">
                  <ButtonLink href={`/users/${id}/document`} variant="gold">
                    <IconFolder className="h-4.5 w-4.5" /> View documents
                  </ButtonLink>
                </div>
              </Card>
            )}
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
