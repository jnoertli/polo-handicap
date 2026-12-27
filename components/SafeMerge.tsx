"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Pl = { id: number; name: string; born: number | null; nationality: string | null; handicaps: { label: string; club: string | null; list: string }[] };
type Pair = { id: number; tier: "strong" | "probable"; reasons: string[]; note?: string; players: [Pl, Pl] };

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
    setPairs(d.pairs); setPending(d.pending); setSel(new Set(d.pairs.filter((p: Pair) => p.tier === "strong").map((p: Pair) => p.id)));
  }

  async function merge() {
    if (!confirm(`Merge ${sel.size} pair(s) into one player each (${pairs?.filter((p) => sel.has(p.id) && p.tier === "probable").length ?? 0} of them only probable)?\n\nEach merge is logged and can be undone one by one under “Split player”.`)) return;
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
    <section className="mt-4 rounded-2xl border border-black bg-white p-4">
      <h2 className="font-semibold">Merge safe pairs</h2>
      <p className="mt-1 text-sm text-black">Two levels. <b>Strong</b>: same birth year and a shared club. <b>Probable</b>: no birth year on one or both sides (for example lists without birth dates), but the name is the same or only a name part is missing, the first name is equal, nothing contradicts, and no third player has a related name (so no possible father or son). Strong pairs are ticked, probable pairs are not: you decide.</p>
      <button disabled={busy} onClick={preview} className="mt-3 rounded-xl border border-black bg-white px-4 py-2 font-medium disabled:opacity-50">{busy && !pairs ? "Searching…" : "Find safe pairs"}</button>
      {msg && <p role="status" className={`mt-3 rounded-xl px-4 py-2 text-sm ${msg.ok ? "border border-black bg-white text-black" : "border border-black bg-white text-black"}`}>{msg.text}</p>}
      {pairs && (
        <div className="mt-4">
          <p className="text-sm"><b>{pairs.length}</b> of {pending} open pairs are safe.{pairs.length === 0 ? " Nothing to merge automatically; the rest needs a look by hand." : ""}</p>
          {pairs.length > 0 && (
            <>
              <div className="mt-2 flex flex-wrap gap-3 text-sm">
                <button className="underline" onClick={() => setSel(new Set(pairs.filter((p) => p.tier === "strong").map((p) => p.id)))}>Select strong only ({pairs.filter((p) => p.tier === "strong").length})</button>
                <button className="underline" onClick={() => setSel(new Set(pairs.map((p) => p.id)))}>Select all ({pairs.length})</button>
                <button className="underline" onClick={() => setSel(new Set())}>Select none</button>
              </div>
              <ul className="mt-2 max-h-96 divide-y divide-black overflow-auto rounded-xl border border-black text-sm">
                {pairs.map((p) => (
                  <li key={p.id} className="px-3 py-2">
                    <label className="flex items-start gap-2">
                      <input type="checkbox" className="mt-1" checked={sel.has(p.id)} onChange={() => toggle(p.id)} />
                      <span>
                        <span className={`mr-2 rounded px-1.5 py-0.5 text-xs font-semibold ${p.tier === "strong" ? "border border-black bg-white text-black" : "border border-brand bg-white text-black"}`}>{p.tier}</span><b>{p.players[0].name}</b> <span className="text-black">≡</span> <b>{p.players[1].name}</b>
                        <span className="block text-xs text-black">{p.reasons.join(" · ")}</span>
                        {p.note && <span className="block text-xs text-black">{p.note}</span>}
                        <span className="block text-xs text-black">{p.players.map((pl) => `#${pl.id}: ${pl.handicaps.map((h) => `${h.label}${h.club ? ` (${h.club})` : ""}`).join(", ") || "no handicaps"}`).join("  |  ")}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <button disabled={busy || sel.size === 0} onClick={merge} className="mt-3 rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-black disabled:opacity-50">{busy ? "Merging…" : `Merge ${sel.size} selected pair${sel.size === 1 ? "" : "s"}`}</button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
