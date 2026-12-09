"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export const KIND_LABEL: Record<string, string> = {
  UNKNOWN: "Not checked yet",
  WEB_PAGE: "Public web page",
  FILE_URL: "File at a fixed link",
  ON_REQUEST: "On request / by mail",
  NOT_PUBLISHED: "No list available",
};

export default function SourceRow({ fipName, kind, url, note, changed }: { fipName: string; kind: string; url: string; note: string; changed?: boolean }) {
  const router = useRouter();
  const [k, setK] = useState(kind), [u, setU] = useState(url), [n, setN] = useState(note);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null);
  async function save(checked: boolean, reviewed = false) {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/sources", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fipName, kind: k, url: u, note: n, checked, reviewed }) });
    setBusy(false);
    if (res.ok) { setMsg("Saved."); router.refresh(); } else setMsg((await res.json().catch(() => ({}))).error ?? "Failed.");
  }
  const input = "w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm";
  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-3">
      <select className={input} value={k} onChange={(e) => setK(e.target.value)}>
        {Object.entries(KIND_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <input className={input} placeholder="Link to the list (optional)" value={u} onChange={(e) => setU(e.target.value)} />
      <input className={input} placeholder="Note (contact, permission, …)" value={n} maxLength={500} onChange={(e) => setN(e.target.value)} />
      <div className="flex items-center gap-3 sm:col-span-3">
        <button disabled={busy} onClick={() => save(false)} className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm font-medium disabled:opacity-50">Save</button>
        <button disabled={busy} onClick={() => save(true)} className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm disabled:opacity-50">Save and mark as checked today</button>
        {changed && <button disabled={busy} onClick={() => save(false, true)} className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-1 text-sm font-medium text-amber-900 disabled:opacity-50">Mark change as reviewed</button>}
        {msg && <span className="text-sm text-slate-600">{msg}</span>}
      </div>
    </div>
  );
}
