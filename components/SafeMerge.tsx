"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Pl = { id: number; name: string; born: number | null; nationality: string | null; handicaps: { label: string; club: string | null; list: string }[] };
type Pair = { id: number; reasons: string[]; note?: string; players: [Pl, Pl] };

/** Vorschau und Zusammenführen sicherer Paare (gleiches Geburtsjahr + gleicher Club + verwandter Name). Nichts passiert ohne Bestätigung; Undo unter /admin/split. */
export default function SafeMerge() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pairs, setPairs] = useState<Pair[] | null>(null);
  const [pending, setPending] = useState(0);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function preview() {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/duplicates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "previewSafe" }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) { setMsg({ ok: false, text: d?.error ?? "Failed." }); return; }
    setPairs(d.pairs); setPending(d.pending); setSel(new Set(d.pairs.map((p: Pair) => p.id)));
  }

  async function merge() {
    if (!confirm(`Merge ${sel.size} pair(s) into one player each?\n\nOnly pairs with the same birth year and the same club are listed. Each merge is logged and can be undone one by one under “Split player”.`)) return;
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/duplicates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "mergeSafe", ids: [...sel] }) }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) { setMsg({ ok: false, text: d?.error ?? "Failed." }); return; }
    setMsg({ ok: true, text: `Merged ${d.merged} pair(s).${d.skipped?.length ? ` ${d.skipped.length} skipped: ${d.skipped.slice(0, 5).map((s: { id: number; why: string }) => `#${s.id} ${s.why}`).join("; ")}` : ""}` });
    setPairs(null); router.refresh();
  }

  const toggle = (id: number) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="font-semibold">Merge safe pairs</h2>
      <p className="mt-1 text-sm text-slate-600">Finds pairs where everything known matches: same birth year, at least one shared club, same first name, related names, no conflicting nationality and no handicap in the same list and category. Father and son never share a birth year. You see the list first and decide.</p>
      <button disabled={busy} onClick={preview} className="mt-3 rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium disabled:opacity-50">{busy && !pairs ? "Searching…" : "Find safe pairs"}</button>
      {msg && <p role="status" className={`mt-3 rounded-xl px-4 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{msg.text}</p>}
      {pairs && (
        <div className="mt-4">
          <p className="text-sm"><b>{pairs.length}</b> of {pending} open pairs are safe.{pairs.length === 0 ? " Nothing to merge automatically; the rest needs a look by hand." : ""}</p>
          {pairs.length > 0 && (
            <>
              <div className="mt-2 flex flex-wrap gap-3 text-sm">
                <button className="underline" onClick={() => setSel(new Set(pairs.map((p) => p.id)))}>Select all</button>
                <button className="underline" onClick={() => setSel(new Set())}>Select none</button>
              </div>
              <ul className="mt-2 max-h-96 divide-y divide-slate-100 overflow-auto rounded-xl border border-slate-200 text-sm">
                {pairs.map((p) => (
                  <li key={p.id} className="px-3 py-2">
                    <label className="flex items-start gap-2">
                      <input type="checkbox" className="mt-1" checked={sel.has(p.id)} onChange={() => toggle(p.id)} />
                      <span>
                        <b>{p.players[0].name}</b> <span className="text-slate-500">≡</span> <b>{p.players[1].name}</b>
                        <span className="block text-xs text-slate-500">{p.reasons.join(" · ")}</span>
                        {p.note && <span className="block text-xs text-amber-800">{p.note}</span>}
                        <span className="block text-xs text-slate-600">{p.players.map((pl) => `#${pl.id}: ${pl.handicaps.map((h) => `${h.label}${h.club ? ` (${h.club})` : ""}`).join(", ") || "no handicaps"}`).join("  |  ")}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <button disabled={busy || sel.size === 0} onClick={merge} className="mt-3 rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">{busy ? "Merging…" : `Merge ${sel.size} selected pair${sel.size === 1 ? "" : "s"}`}</button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
