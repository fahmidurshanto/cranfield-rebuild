"use client";

import Shell from "@/components/Shell";

export default function UsersPage() {
  return (
    <Shell title="Users">
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500">
        Customer list and management arrive in Phase 2, on the existing
        <span className="font-mono"> users </span> collection — no data structure change.
      </section>
    </Shell>
  );
}
