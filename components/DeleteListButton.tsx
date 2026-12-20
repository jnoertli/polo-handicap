"use client";

import { useState } from "react";

/** Löscht eine Liste (action "list") oder alle Listen eines Komitees (action "committee"). Verlangt die Eingabe von DELETE. */
export default function DeleteListButton({ action, id, label, what }: { action: "list" | "committee"; id: number; label: string; what: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [removePlayers, setRemovePlayers] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/lists", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, id, confirm: text, removePlayers }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) { setMsg(`Deleted: ${d.lists} list(s), ${d.handicaps} handicaps, ${d.players} players without any handicap left.`); setTimeout(() => window.location.reload(), 2500); }
    else setMsg(d?.error ?? "Failed. Please try again.");
  }

  if (!open) return <button type="button" onClick={() => setOpen(true)} className="rounded-full border border-red-300 px-3 py-1 text-sm font-medium text-red-700 hover:bg-red-50">{label}</button>;
  return (
    <div className="mt-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm">
      <p className="font-semibold text-red-900">This permanently deletes {what}. It cannot be undone.</p>
      <label className="mt-2 flex items-start gap-2"><input type="checkbox" checked={removePlayers} onChange={(e) => setRemovePlayers(e.target.checked)} className="mt-1" /><span>Also remove players who have no handicap left afterwards.</span></label>
      <label className="mt-2 block">Type DELETE to confirm
        <input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" className="mt-1 w-40 rounded-lg border border-red-300 bg-white px-3 py-1.5" />
      </label>
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={busy || text !== "DELETE"} onClick={run} className="rounded-full bg-red-700 px-4 py-1.5 font-semibold text-white disabled:opacity-40">{busy ? "Deleting…" : "Delete now"}</button>
        <button type="button" disabled={busy} onClick={() => { setOpen(false); setText(""); }} className="rounded-full border border-slate-300 bg-white px-4 py-1.5">Cancel</button>
      </div>
      {msg && <p role="status" className="mt-2 text-slate-800">{msg}</p>}
    </div>
  );
}
