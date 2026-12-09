"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CheckNowButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function run() {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/sources/check", { method: "POST" }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) { setMsg(d?.error ?? "Check failed."); return; }
    const r = d.results as { status: string }[];
    const n = (s: string) => r.filter((x) => x.status === s).length;
    setMsg(`Checked ${r.length}: ${n("changed")} changed, ${n("unchanged")} unchanged, ${n("baseline")} first snapshot, ${n("error")} error(s).`);
    router.refresh();
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button disabled={busy} onClick={run} className="rounded-lg bg-brand px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Checking…" : "Check all sources now"}</button>
      {msg && <span className="text-sm text-slate-600">{msg}</span>}
    </div>
  );
}
