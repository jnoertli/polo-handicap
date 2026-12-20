"use client";

import { useState } from "react";

type H = { id: number; label: string };

export function SplitForm({ playerId, firstName, lastName, handicaps }: { playerId: number; firstName: string; lastName: string; handicaps: H[] }) {
  const [sel, setSel] = useState<number[]>([]);
  const [first, setFirst] = useState(firstName);
  const [last, setLast] = useState(lastName);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function go() {
    if (!confirm(`Move ${sel.length} handicap(s) to a new player “${first} ${last}”?`)) return;
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/split", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "split", playerId, handicapIds: sel, firstName: first, lastName: last }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) { setMsg({ ok: true, text: `Done: ${d.moved} handicap(s) moved to new player #${d.newPlayerId}.` }); setTimeout(() => window.location.assign(`/admin/split?id=${playerId}`), 1500); }
    else setMsg({ ok: false, text: d?.error ?? "Failed." });
  }

  return (
    <div className="mt-4">
      <p className="text-sm font-medium">Tick the handicaps that belong to a different person:</p>
      <ul className="mt-2 space-y-1 text-sm">
        {handicaps.map((h) => (
          <li key={h.id}><label className="flex items-start gap-2"><input type="checkbox" checked={sel.includes(h.id)} onChange={(e) => setSel(e.target.checked ? [...sel, h.id] : sel.filter((x) => x !== h.id))} className="mt-1" /><span>{h.label}</span></label></li>
        ))}
      </ul>
      <div className="mt-4 grid max-w-md gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">First name of the new player<input value={first} onChange={(e) => setFirst(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" /></label>
        <label className="text-sm font-medium">Last name<input value={last} onChange={(e) => setLast(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" /></label>
      </div>
      <p className="mt-1 text-xs text-slate-500">Add a suffix such as “Jr” or “(h)” to the last name if the source uses one. Birth year and nationality of the new player stay empty.</p>
      {msg && <p role="status" className={`mt-3 rounded-xl px-4 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{msg.text}</p>}
      <button type="button" disabled={busy || !sel.length} onClick={go} className="mt-3 rounded-full bg-brand px-5 py-2 font-semibold text-white disabled:opacity-40">{busy ? "…" : `Move ${sel.length || ""} to a new player`}</button>
    </div>
  );
}

export function UndoMergeButton({ logId }: { logId: number }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function go() {
    if (!confirm("Undo this merge? The removed player is created again and gets its handicaps back.")) return;
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/split", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "undo", logId }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) { setMsg(`Undone (${d.moved} handicaps moved back).`); setTimeout(() => window.location.reload(), 1500); } else setMsg(d?.error ?? "Failed.");
  }
  return <span><button type="button" disabled={busy} onClick={go} className="rounded-full border border-slate-300 px-3 py-1 text-sm hover:border-brand disabled:opacity-50">Undo</button>{msg && <span className="ml-2 text-sm text-slate-600">{msg}</span>}</span>;
}

export function DeletePlayerButton({ playerId, name, count }: { playerId: number; name: string; count: number }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function go() {
    const typed = prompt(`Delete “${name}” completely, including ${count} handicap(s)? This cannot be undone.\nType DELETE to confirm.`);
    if (typed !== "DELETE") return;
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/split", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "delete", playerId, confirm: "DELETE" }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) { setMsg(`Deleted (${d.handicaps} handicaps).`); setTimeout(() => window.location.assign("/admin/split"), 1500); } else setMsg(d?.error ?? "Failed.");
  }
  return <div className="mt-6 border-t border-slate-100 pt-4"><button type="button" disabled={busy} onClick={go} className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Delete this player completely</button>{msg && <span className="ml-3 text-sm text-slate-600">{msg}</span>}<p className="mt-1 text-xs text-slate-500">Removes the player and all of their handicaps. Other players are not touched.</p></div>;
}
