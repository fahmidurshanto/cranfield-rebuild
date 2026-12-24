"use client";

import Link from "next/link";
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
            Upload, download and manage documents on the same file records
            as before.
          </p>
          <Link href="/documents" className="mt-3 inline-block text-sm font-semibold text-blue-700 hover:underline">
            Open documents →
          </Link>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold">{isAdmin ? "Customers" : "Your account"}</h2>
          <p className="mt-2 text-sm text-slate-500">
            {isAdmin
              ? "Create, edit and deactivate customers on the same user records."
              : "Your account details stay exactly as they were in the previous portal."}
          </p>
          <Link
            href={isAdmin ? "/users" : user?.id ? "/users/" + user.id : "/documents"}
            className="mt-3 inline-block text-sm font-semibold text-blue-700 hover:underline"
          >
            {isAdmin ? "Open users →" : "Open my profile →"}
          </Link>
        </section>
      </div>
    </Shell>
  );
}
