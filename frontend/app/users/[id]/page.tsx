"use client";

import { Suspense, use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import AdminPortalMessages from "@/components/portal-messages/AdminPortalMessages";
import TrustFinanceFields, {
  DEFAULT_MEMBERSHIP_FIELDS,
  membershipFieldsFromUser,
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


// The Membership finance card above already shows Finance total + Oriental
// travel / Viva Le Concierge Club / Nixdax breakdown from the trust fields.
// For many records FinancialSummaryList holds exactly those same amounts
// (plus an accumulated-total row), so showing both reads as a double show
// (Saad vai feedback 2026-12-31). Customer view hides the embedded list
// only when every row duplicates the membership card; any extra or
// different entry keeps the list visible, and admin always keeps it so
// both stored sources stay editable. Data and save flow are unchanged.
function financialSummaryDuplicatesMembership(
  user: UserRecord | null,
  membershipFields: DynamicFieldRow[],
): boolean {
  const rows = user?.FinancialSummaryList ?? [];
  if (!user || rows.length === 0) return true;
  const amountOf = (v: unknown): number | null => {
    const n = Number(String(v ?? "").replace(/[^0-9.\-]/g, ""));
    return Number.isFinite(n) && String(v ?? "").trim() ? n : null;
  };
  const membershipAmounts = [
    amountOf(user.Finance),
    ...membershipFields.map((row) => amountOf(row.value)),
  ].filter((n): n is number => n !== null);
  const legacyLabels = new Map<string, string>(
    DEFAULT_MEMBERSHIP_FIELDS.map(([key, label]) => [key, label.toLowerCase()]),
  );
  const knownNames = [
    ...membershipFields.map((row) => row.label.trim().toLowerCase()),
    ...membershipFields
      .map((row) => (row.legacyKey ? legacyLabels.get(row.legacyKey) : undefined))
      .filter((label): label is string => Boolean(label)),
    "total",
    "disbursement",
    "finance",
  ].filter(Boolean);
  return rows.every((row) => {
    const name = String(row.FieldName ?? "").toLowerCase();
    const knownName = knownNames.some(
      (known) => name.includes(known) || known.includes(name),
    );
    const amount = amountOf(row.FieldAmount);
    // Card falls back to these rows when trust fields are empty, so known
    // membership rows are duplicates either way; extra rows stay visible.
    return (
      knownName &&
      amount !== null &&
      (membershipAmounts.length === 0 || membershipAmounts.includes(amount))
    );
  });
}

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
  const [membershipFields, setMembershipFields] = useState<DynamicFieldRow[]>([]);
  const [trustFields, setTrustFields] = useState<DynamicFieldRow[]>([]);
  const [password, setPassword] = useState("");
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
        next.Finance = u.Finance == null ? "" : String(u.Finance);
        next.Active = Boolean(u.Active);
        setForm(next);
        setMembershipFields(membershipFieldsFromUser(u));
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
    let cleanedMembership = membershipFields;
    let cleanedTrust = trustFields;
    if (isAdmin) {
      const membership = cleanDynamicRows(membershipFields, "Membership finance");
      if ("error" in membership) {
        setError(membership.error);
        return;
      }
      const trust = cleanDynamicRows(trustFields, "Trust & compliance");
      if ("error" in trust) {
        setError(trust.error);
        return;
      }
      cleanedMembership = membership.rows;
      cleanedTrust = trust.rows;
    }
    setBusy(true);
    setError("");
    try {
      const payload: Record<string, unknown> = { ItemId: id };
      for (const [key] of CORE_FIELDS) payload[key] = form[key] ?? "";
      if (isAdmin) {
        payload.Finance = form.Finance === "" ? null : Number(form.Finance);
        // The complete field set for each section: fields the admin
        // removed are absent here, added fields are new rows. The
        // backend keeps the legacy fixed fields in sync from these.
        payload.MembershipFinanceList = serializeDynamicFields(cleanedMembership);
        payload.TrustComplianceList = serializeDynamicFields(cleanedTrust);
        payload.Active = Boolean(form.Active);
      }
      if (password) payload.Password = password;
      const data = await apiFetch<ApiEnvelope<UserRecord>>("/user/update", {
        method: "POST",
        body: payload,
      });
      setUser(data.Data);
      if (isAdmin) {
        setMembershipFields(membershipFieldsFromUser(data.Data));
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
                    {[user.Email, user.Phone, user.NameOfCompany].filter(Boolean).join(" · ") || "—"}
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
                  <Field
                    label="Password"
                    htmlFor="f-password"
                    hint="Leave blank to keep the current password; type a new one (min 8) to change it."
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
                  title="Trust & finance fields"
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
                <TrustFinanceFields
                  financeTotal={String(form.Finance ?? "")}
                  onFinanceTotalChange={(value) => setForm({ ...form, Finance: value })}
                  membershipFields={membershipFields}
                  onMembershipFieldsChange={setMembershipFields}
                  trustFields={trustFields}
                  onTrustFieldsChange={setTrustFields}
                  financialSummary={user?.FinancialSummaryList}
                  hasStoredMembershipFields={Array.isArray(user?.MembershipFinanceList)}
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

            {isAdmin && (user.Roles || []).includes("customer") && (
              <Suspense fallback={null}>
                <AdminPortalMessages userId={id} customerName={displayName} />
              </Suspense>
            )}

            <div data-embedded-lists className="grid items-start gap-4 lg:grid-cols-2">
              {LISTS.filter(
                (list) =>
                  isAdmin ||
                  list.key !== "FinancialSummaryList" ||
                  !financialSummaryDuplicatesMembership(user, membershipFields),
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
