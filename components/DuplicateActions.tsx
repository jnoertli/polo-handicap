"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DuplicateActions({ id }: { id: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function go(action: "same" | "distinct") {
    if (action === "same" && !confirm("Merge these two entries into one player? This cannot be undone.")) return;
    setBusy(true); setErr(null);
    const res = await fetch("/api/admin/duplicates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    setBusy(false);
    if (res.ok) router.refresh(); else setErr((await res.json().catch(() => ({}))).error ?? "Failed.");
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button disabled={busy} onClick={() => go("same")} className="rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">Same person: merge</button>
      <button disabled={busy} onClick={() => go("distinct")} className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium disabled:opacity-50">Different people</button>
      {err && <span role="alert" className="text-sm text-red-700">{err}</span>}
    </div>
  );
}
