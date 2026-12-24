"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import { getUser } from "@/lib/auth";
import { apiFetch, type ApiEnvelope, type UserRecord } from "@/lib/api";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  EmptyState,
  Field,
  IconFolder,
  IconPlus,
  IconSearch,
  IconUser,
  IconUsers,
  IconX,
  Input,
  Modal,
  PageHeader,
  Pager,
  RoleBadges,
  StatusBadge,
  TableSkeleton,
  TableWrap,
  Td,
  Th,
  Thead,
  Tr,
  useToast,
} from "@/components/ui";

const emptyForm = {
  FirstName: "",
  LastName: "",
  DisplayName: "",
  Email: "",
  Phone: "",
  NameOfCompany: "",
  Password: "",
  Active: true,
};

const CREATE_FIELDS = [
  ["FirstName", "First name", "text", true],
  ["LastName", "Last name", "text", true],
  ["DisplayName", "Display name (optional)", "text", false],
  ["Email", "Email", "email", true],
  ["Phone", "Phone", "tel", false],
  ["NameOfCompany", "Company", "text", false],
  ["Password", "Initial password (optional, min 8)", "password", false],
] as const;

export default function UsersPage() {
  const me = getUser();
  const isAdmin = (me?.Roles || []).includes("admin");
  const { toast } = useToast();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [keyword, setKeyword] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  // Phase 3D server pagination: page/limit go to the API, search stays
  // server-side, TotalCount/TotalPages come back exact.
  const fetchUsers = useCallback(async (kw: string, pageNo: number, limit: number) => {
    const q = new URLSearchParams({ page: String(pageNo), limit: String(limit) });
    if (kw.trim()) q.set("keyword", kw.trim());
    const data = await apiFetch<ApiEnvelope<UserRecord[]>>(`/user/get?${q.toString()}`);
    return {
      users: data.Data || [],
      total: data.TotalCount ?? (data.Data || []).length,
      page: data.Page ?? pageNo,
      totalPages: data.TotalPages ?? 0,
    };
  }, []);

  const load = useCallback(
    (kw: string, pageNo = 1, limit = pageSize) => {
      setLoading(true);
      setError("");
      setAppliedKeyword(kw.trim());
      return fetchUsers(kw, pageNo, limit)
        .then(({ users: rows, total: count, page: current, totalPages: pages }) => {
          setUsers(rows);
          setTotal(count);
          setPage(current);
          setTotalPages(pages);
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Failed to load customers"))
        .finally(() => setLoading(false));
    },
    [fetchUsers, pageSize],
  );

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    fetchUsers("", 1, 20)
      .then(({ users: rows, total: count, page: current, totalPages: pages }) => {
        if (cancelled) return;
        setUsers(rows);
        setTotal(count);
        setPage(current);
        setTotalPages(pages);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load customers");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, fetchUsers]);

  async function createCustomer(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const payload: Record<string, unknown> = { ...form };
      if (!payload.Password) delete payload.Password;
      if (!payload.DisplayName) delete payload.DisplayName;
      const data = await apiFetch<ApiEnvelope<UserRecord>>("/user/createCustomer", {
        method: "POST",
        body: payload,
      });
      toast(
        "success",
        data.Data.ActivationPending
          ? data.Data.ActivationEmailSent
            ? `Customer created — activation email sent to ${data.Data.Email}`
            : `Customer created, but the activation email could not be sent. Open the customer and resend it.`
          : `Customer created: ${data.Data.DisplayName} (${data.Data.Email})`,
      );
      setForm(emptyForm);
      setShowCreate(false);
      await load(keyword);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  if (!isAdmin) {
    return (
      <AppShell>
        <div className="stagger space-y-6">
          <PageHeader eyebrow="Customers" title="Customers" />
          <Card>
            <EmptyState
              icon={<IconUsers className="h-7 w-7" />}
              title="Administrators only"
              description="Customer accounts can view their own profile and documents."
              action={
                <div className="flex flex-wrap justify-center gap-2.5">
                  {me?.id && (
                    <ButtonLink href={`/users/${me.id}`}>
                      <IconUser className="h-4.5 w-4.5" /> My profile
                    </ButtonLink>
                  )}
                  <ButtonLink href="/documents" variant="secondary">
                    <IconFolder className="h-4.5 w-4.5" /> My documents
                  </ButtonLink>
                </div>
              }
            />
          </Card>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="stagger space-y-6">
        <PageHeader
          eyebrow="Customers"
          title="Customers"
          description="Customer accounts on the existing user records — same fields, same roles."
          actions={
            <Button onClick={() => setShowCreate(true)}>
              <IconPlus className="h-4.5 w-4.5" /> New customer
            </Button>
          }
        />

        {error && <Alert>{error}</Alert>}

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <form
              className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                void load(keyword);
              }}
            >
              <div className="relative min-w-56 flex-1 sm:max-w-md">
                <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />
                <Input
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Search name, email, phone or company…"
                  aria-label="Search customers"
                  className="pl-10"
                />
                {keyword && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setKeyword("");
                      void load("");
                    }}
                    className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  >
                    <IconX className="h-4 w-4" />
                  </button>
                )}
              </div>
              <Button type="submit" variant="secondary" loading={loading && appliedKeyword !== ""}>
                Search
              </Button>
            </form>
            <p className="hidden text-sm font-medium text-slate-500 sm:block" aria-live="polite">
              {loading
                ? "Loading customers…"
                : `${total} customer${total === 1 ? "" : "s"}${appliedKeyword ? ` for “${appliedKeyword}”` : ""}`}
            </p>
          </div>

          {loading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : users.length === 0 ? (
            <EmptyState
              icon={<IconUsers className="h-7 w-7" />}
              title={appliedKeyword ? "No customers match your search" : "No customers yet"}
              description={
                appliedKeyword
                  ? `Nothing found for “${appliedKeyword}”. Try a different name, email or company.`
                  : "Create the first customer account to get started."
              }
              action={
                appliedKeyword ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setKeyword("");
                      void load("");
                    }}
                  >
                    Clear search
                  </Button>
                ) : (
                  <Button onClick={() => setShowCreate(true)}>
                    <IconPlus className="h-4.5 w-4.5" /> New customer
                  </Button>
                )
              }
            />
          ) : (
            <TableWrap tableClassName="min-w-[348px] md:min-w-[640px]">
              <Thead>
                <Th>Customer</Th>
                <Th className="hidden md:table-cell">Phone</Th>
                <Th className="hidden lg:table-cell">Company</Th>
                <Th className="hidden sm:table-cell">Role</Th>
                <Th>Status</Th>
                <Th className="hidden text-right sm:table-cell">
                  <span className="sr-only">Open</span>
                </Th>
              </Thead>
              <tbody>
                {users.map((u) => {
                  const name =
                    u.DisplayName || `${u.FirstName || ""} ${u.LastName || ""}`.trim() || "Customer";
                  return (
                    <Tr key={u.ItemId} className="group">
                      <Td>
                        <Link href={`/users/${u.ItemId}`} className="flex items-center gap-3.5">
                          <Avatar name={name} email={u.Email} />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-navy-950 transition-colors group-hover:text-navy-600">
                              {name}
                            </span>
                            <span className="block truncate text-[13px] text-slate-500">
                              {u.Email || "—"}
                            </span>
                          </span>
                        </Link>
                      </Td>
                      <Td className="hidden text-slate-600 md:table-cell">{u.Phone || "—"}</Td>
                      <Td className="hidden max-w-48 truncate text-slate-600 lg:table-cell">
                        {u.NameOfCompany || "—"}
                      </Td>
                      <Td className="hidden sm:table-cell">
                        <RoleBadges roles={u.Roles} />
                      </Td>
                      <Td>
                        {u.ActivationPending ? (
                          <Badge tone="gold" dot>
                            Pending activation
                          </Badge>
                        ) : (
                          <StatusBadge active={u.Active} />
                        )}
                      </Td>
                      <Td className="hidden text-right sm:table-cell">
                        <Link
                          href={`/users/${u.ItemId}`}
                          aria-label={`Open ${name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition-all duration-200 group-hover:bg-navy-50 group-hover:text-navy-700"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4.5 w-4.5" aria-hidden="true">
                            <path d="m9 6 6 6-6 6" />
                          </svg>
                        </Link>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </TableWrap>
          )}
          {!loading && users.length > 0 && (
            <Pager
              page={page}
              totalPages={totalPages}
              total={total}
              pageSize={pageSize}
              itemCount={users.length}
              loading={loading}
              onPageChange={(next) => void load(appliedKeyword, next)}
              onPageSizeChange={(size) => {
                setPageSize(size);
                void load(appliedKeyword, 1, size);
              }}
            />
          )}
        </Card>
      </div>

      <Modal
        open={showCreate}
        onClose={() => !busy && setShowCreate(false)}
        title="Create customer"
        description="Stored in the existing users collection with the same fields and roles as before."
        wide
      >
        <form onSubmit={createCustomer} className="space-y-5">
          {formError && <Alert>{formError}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            {CREATE_FIELDS.map(([key, label, type, required]) => (
              <Field
                key={key}
                label={label}
                htmlFor={`create-${key}`}
                hint={
                  key === "Password"
                    ? "Leave blank to send an activation email — the customer sets their own password from the link."
                    : undefined
                }
                className={key === "Password" ? "sm:col-span-2" : undefined}
              >
                <Input
                  id={`create-${key}`}
                  type={type}
                  required={required}
                  autoComplete={key === "Password" ? "new-password" : key === "Email" ? "email" : undefined}
                  value={String(form[key])}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                />
              </Field>
            ))}
          </div>
          {form.Password ? (
            <Checkbox
              label="Active — customer can sign in"
              checked={form.Active}
              onChange={(e) => setForm({ ...form, Active: e.target.checked })}
            />
          ) : (
            <p className="rounded-xl bg-gold-100/60 px-3.5 py-2.5 text-[13px] font-medium text-gold-700 ring-1 ring-gold-200">
              No password: the account stays inactive until the customer sets
              one from the activation email link.
            </p>
          )}
          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setShowCreate(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              {!busy && <IconPlus className="h-4.5 w-4.5" />}
              {busy ? "Creating…" : "Create customer"}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
