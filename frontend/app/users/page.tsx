"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import { getUser } from "@/lib/auth";
import { apiFetch, type ApiEnvelope, type UserRecord } from "@/lib/api";
import {
  Alert,
  Avatar,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  EmptyState,
  Field,
  IconFolder,
  IconPlus,
  IconUser,
  IconUsers,
  Input,
  Modal,
  PageHeader,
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
  CustomerUserId: "",
  Email: "",
  Phone: "",
  NRIC: "",
  Address: "",
  Password: "",
  Active: true,
};

const CREATE_FIELDS = [
  ["FirstName", "First name", "text", true],
  ["LastName", "Last name", "text", true],
  ["CustomerUserId", "User ID (optional)", "text", false],
  ["Email", "Email", "email", true],
  ["Phone", "Phone", "tel", false],
  ["NRIC", "NRIC", "text", false],
  ["Address", "Address", "text", false],
  ["Password", "Password (min 8)", "password", true],
] as const;

export default function UsersPage() {
  const me = getUser();
  const isAdmin = (me?.Roles || []).includes("admin");
  const { toast } = useToast();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  // Old live flow: every customer on one page, no search or pagination.
  // Walk the paginated API so nothing caps at 100.
  const fetchAll = useCallback(async () => {
    const all: UserRecord[] = [];
    let pageNo = 1;
    let pages = 1;
    while (pageNo <= pages) {
      const data = await apiFetch<ApiEnvelope<UserRecord[]>>(
        `/user/get?page=${pageNo}&limit=100`,
      );
      all.push(...(data.Data || []));
      pages = data.TotalPages ?? 1;
      pageNo += 1;
    }
    return all;
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    return fetchAll()
      .then(setUsers)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load customers"),
      )
      .finally(() => setLoading(false));
  }, [fetchAll]);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    fetchAll()
      .then((rows) => {
        if (!cancelled) setUsers(rows);
      })
      .catch((err) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "Failed to load customers");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, fetchAll]);

  async function createCustomer(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const payload: Record<string, unknown> = { ...form };
      const data = await apiFetch<ApiEnvelope<UserRecord>>("/user/createCustomer", {
        method: "POST",
        body: payload,
      });
      toast(
        "success",
        `Customer created: ${data.Data.DisplayName} (${data.Data.Email})`,
      );
      setForm(emptyForm);
      setShowCreate(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  if (!isAdmin) {
    return (
      <AppShell compactHero hero={<PageHeader tone="hero" eyebrow="Customers" title="Customers" />}>
        <div className="stagger space-y-6">
          <Card>
            <EmptyState
              icon={<IconUsers className="h-7 w-7" />}
              title="Administrators only"
              description="Customer accounts can view their own profile and documents."
              action={
                <div className="flex flex-wrap justify-center gap-2.5">
                  {me?.id && (
                    <ButtonLink href={`/users/${me.id}`} variant="gold">
                      <IconUser className="h-4.5 w-4.5" /> My profile
                    </ButtonLink>
                  )}
                  <ButtonLink href={me?.id ? `/users/${me.id}/document` : "/dashboard"} variant="secondary">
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
    <AppShell
      compactHero
      hero={
        <PageHeader
          tone="hero"
          eyebrow="Customers"
          title="Customers"
          description="Customer accounts on the existing user records — same fields, same roles."
          actions={
            <Button variant="gold" size="lg" onClick={() => setShowCreate(true)}>
              <IconPlus className="h-4.5 w-4.5" /> New customer
            </Button>
          }
        />
      }
    >
      <div className="stagger space-y-6">

        {error && <Alert>{error}</Alert>}

        <Card className="overflow-hidden">
          {loading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : users.length === 0 ? (
            <EmptyState
              icon={<IconUsers className="h-7 w-7" />}
              title="No customers yet"
description="Create the first customer account to get started."
              action={
                <Button variant="gold" onClick={() => setShowCreate(true)}>
                  <IconPlus className="h-4.5 w-4.5" /> New customer
                </Button>
              }
            />
          ) : (
            <TableWrap tableClassName="min-w-[320px] md:min-w-[760px]">
              <Thead>
                <Th>Customer</Th>
                <Th className="hidden md:table-cell">User ID</Th>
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
                          <span className="min-w-0 max-w-[168px] sm:max-w-none">
                            <span className="block truncate font-semibold text-navy-950 transition-colors group-hover:text-logo-blue-700">
                              {name}
                            </span>
                            <span className="block truncate text-[13px] text-slate-500">
                              {u.Email || "—"}
                            </span>
                          </span>
                        </Link>
                      </Td>
                      <Td className="hidden font-medium text-slate-700 md:table-cell">
                        {u.CustomerUserId || "—"}
                      </Td>
                      <Td className="hidden text-slate-600 md:table-cell">{u.Phone || "—"}</Td>
                      <Td className="hidden max-w-48 truncate text-slate-600 lg:table-cell">
                        {u.NameOfCompany || "—"}
                      </Td>
                      <Td className="hidden sm:table-cell">
                        <RoleBadges roles={u.Roles} />
                      </Td>
                      <Td>
                        <StatusBadge active={u.Active} />
                      </Td>
                      <Td className="hidden text-right sm:table-cell">
                        <Link
                          href={`/users/${u.ItemId}`}
                          aria-label={`Open ${name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition-all duration-200 group-hover:bg-logo-blue-50 group-hover:text-logo-blue-700"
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
        </Card>
      </div>

      <Modal
        open={showCreate}
        onClose={() => !busy && setShowCreate(false)}
        title="Create customer"
        description="Stored in the existing users collection with the same fields and roles as before."
        wide
      >
        <form onSubmit={createCustomer} className="space-y-5" autoComplete="off">
          {formError && <Alert>{formError}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            {CREATE_FIELDS.map(([key, label, type, required]) => (
              <Field
                key={key}
                label={label}
                htmlFor={`create-${key}`}
                hint={
                  key === "Password"
                    ? "The customer signs in with this password — share it with them securely."
                    : key === "CustomerUserId"
                      ? "Optional, but must be unique — no spaces. Sign-in stays email + password."
                      : undefined
                }
                className={key === "Password" ? "sm:col-span-2" : undefined}
              >
                <Input
                  id={`create-${key}`}
                  name={`customer-${key.toLowerCase()}`}
                  type={type}
                  required={required}
                  autoComplete={key === "Password" ? "new-password" : "off"}
                  value={String(form[key])}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                />
              </Field>
            ))}
          </div>
          <Checkbox
            label="Active — customer can sign in"
            checked={form.Active}
            onChange={(e) => setForm({ ...form, Active: e.target.checked })}
          />
          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setShowCreate(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="gold" loading={busy}>
              {!busy && <IconPlus className="h-4.5 w-4.5" />}
              {busy ? "Creating…" : "Create customer"}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
