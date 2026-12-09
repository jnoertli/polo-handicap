"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function PendingActions({ id }: { id: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null);
  async function act(action: "approve" | "reject") {
    if (action === "approve" && !confirm("Import this list into the database?")) return;
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/pending", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) { setMsg(j.result ?? "Done."); router.refresh(); } else setMsg(j.error ?? "Failed.");
  }
  return (
    <div className="mt-3 flex items-center gap-3">
      <button disabled={busy} onClick={() => act("approve")} className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">Approve and import</button>
      <button disabled={busy} onClick={() => act("reject")} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-50">Reject</button>
      {msg && <span className="text-sm text-slate-600">{msg}</span>}
    </div>
  );
}
