"use client";

import { useState } from "react";

export type QuickCommittee = { id: number; label: string; listDate: string; rows: { category: string; label: string; value: string }[] };
const CATEGORY_OPTIONS: [string, string][] = [["GENERAL", "General"], ["MIXED", "Mixed"], ["MEN", "Men"], ["WOMEN", "Women"], ["ARENA", "Arena"], ["MEN_ARENA", "Men Arena"], ["WOMEN_ARENA", "Women Arena"], ["AMATEUR", "Amateur"], ["YOUTH", "Youth"], ["UNSPECIFIED", "(no category)"]];
const input = "mt-1 w-full rounded-xl border border-black px-3 py-2";

export function QuickUpdateForm({ playerId, playerName, committees }: { playerId: number; playerName: string; committees: QuickCommittee[] }) {
  const [committeeId, setCommitteeId] = useState(committees[0]?.id ?? 0);
  const current = committees.find((c) => c.id === committeeId);
  const [category, setCategory] = useState(current?.rows[0]?.category ?? "GENERAL");
  const [value, setValue] = useState("");
  const [temporary, setTemporary] = useState(false);
  const [validFrom, setValidFrom] = useState(new Date().toISOString().slice(0, 10));
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const oldRow = current?.rows.find((r) => r.category === category);
  const valid = value.trim() !== "" && Number.isFinite(Number(value.replace(",", "."))) && source.trim().length >= 3 && /^\d{4}-\d{2}-\d{2}$/.test(validFrom);

  function pick(id: number) {
    setCommitteeId(id);
    const c = committees.find((x) => x.id === id);
    if (c && !c.rows.some((r) => r.category === category)) setCategory(c.rows[0]?.category ?? "GENERAL");
  }

  async function go() {
    const v = Number(value.replace(",", "."));
    const nv = v > 0 ? `+${v}` : String(v);
    if (!confirm(`${playerName}, ${current?.label}${oldRow ? ` (${CATEGORY_OPTIONS.find((o) => o[0] === category)?.[1]}: ${oldRow.value} → ${nv})` : `: ${nv}`}\nValid from ${validFrom}\nSource: ${source.trim()}\n\nSave this change to the live database?`)) return;
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/update", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "apply", playerId, committeeId, category, value: v, temporary, validFrom, source }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) { setMsg({ ok: true, text: `Saved. New list “${d.sourceFile}”${d.carried ? `, ${d.carried} other categor${d.carried === 1 ? "y" : "ies"} copied unchanged` : ""}. Open the player page to check.` }); setTimeout(() => window.location.assign(`/admin/update?id=${playerId}`), 1800); }
    else setMsg({ ok: false, text: d?.error ?? "Failed." });
  }

  if (!committees.length) return <p className="mt-4 text-sm text-black">This player has no handicap in any committee yet. Import a list first.</p>;
  return (
    <div className="mt-4 grid max-w-xl gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium sm:col-span-2">Country / committee
        <select className={input} value={committeeId} onChange={(e) => pick(Number(e.target.value))}>
          {committees.map((c) => <option key={c.id} value={c.id}>{c.label} (list {c.listDate}: {c.rows.map((r) => `${r.label ? r.label + " " : ""}${r.value}`).join(", ")})</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Category
        <select className={input} value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORY_OPTIONS.map(([k, l]) => <option key={k} value={k}>{l}{current?.rows.some((r) => r.category === k) ? "" : " (not in the current list)"}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">New handicap{oldRow ? <span className="font-normal text-black"> (now {oldRow.value})</span> : null}
        <input id="qu-value" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. 10 or -1" className={input} />
      </label>
      <label className="text-sm font-medium">Valid from
        <input id="qu-date" type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} className={input} />
      </label>
      <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={temporary} onChange={(e) => setTemporary(e.target.checked)} /> Temporary handicap</label>
      <label className="text-sm font-medium sm:col-span-2">Source of this change (required)
        <input id="qu-source" value={source} maxLength={120} onChange={(e) => setSource(e.target.value)} placeholder="e.g. AAP announcement, mid-season change" className={input} />
      </label>
      {msg && <p role="status" className={`rounded-xl px-4 py-2 text-sm sm:col-span-2 ${msg.ok ? "border border-black bg-white text-black" : "border border-black bg-white text-black"}`}>{msg.text}</p>}
      <div className="sm:col-span-2">
        <button type="button" disabled={busy || !valid} onClick={go} className="rounded-full bg-brand px-5 py-2 font-semibold text-white disabled:opacity-40">{busy ? "…" : "Save change"}</button>
      </div>
    </div>
  );
}

export function UndoQuickButton({ listId, playerId, label }: { listId: number; playerId: number; label: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function go() {
    if (!confirm(`Undo this update for ${label}? The handicaps of this player in that manual list are removed. The earlier list is not touched.`)) return;
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/update", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "undo", listId, playerId }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) window.location.reload(); else setMsg(d?.error ?? "Failed.");
  }
  return <span><button type="button" disabled={busy} onClick={go} className="text-sm text-black underline disabled:opacity-40">{busy ? "…" : "Undo"}</button>{msg && <span className="ml-2 text-sm text-black">{msg}</span>}</span>;
}
