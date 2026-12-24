"use client";

import Shell from "@/components/Shell";
import { getUser } from "@/lib/auth";

export default function DashboardPage() {
  const user = getUser();
  const isAdmin = (user?.Roles || []).includes("admin");
  return (
    <Shell title="Dashboard">
      <div className="grid gap-4 sm:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold">Welcome{user?.DisplayName ? `, ${user.DisplayName}` : ""}</h2>
          <p className="mt-2 text-sm text-slate-500">
            You are signed in to the rebuilt Cranfield portal. The existing database
            structure is unchanged — this frontend and API sit on top of it.
          </p>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold">Documents</h2>
          <p className="mt-2 text-sm text-slate-500">
            Document upload and download arrive in the next phase, on the same
            file records as before.
          </p>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold">{isAdmin ? "Customers" : "Your account"}</h2>
          <p className="mt-2 text-sm text-slate-500">
            {isAdmin
              ? "Customer management arrives in the next phase, reading the same user records."
              : "Your account details stay exactly as they were in the previous portal."}
          </p>
        </section>
      </div>
    </Shell>
  );
}
