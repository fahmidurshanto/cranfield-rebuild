"use client";

import Shell from "@/components/Shell";

export default function DocumentsPage() {
  return (
    <Shell title="Documents">
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500">
        Document upload and download arrive in Phase 2, on the existing
        <span className="font-mono"> fileinfos </span> records — no data structure change.
      </section>
    </Shell>
  );
}
