"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export type PairHandicap = { id: number; label: string; detail: string };
export type PairPlayer = { id: number; name: string; born: string; nationality: string; handicaps: PairHandicap[] };

/** Die beiden Spieler eines Prüfpaars. Einzelne Handicaps lassen sich per Drag & Drop (oder Knopf „move“) zum anderen Spieler verschieben. */
export default function DuplicatePair({ candidateId, players }: { candidateId: number; players: [PairPlayer, PairPlayer] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);

  async function move(handicapId: number, toPlayerId: number) {
    setBusy(true); setErr(null);
    const res = await fetch("/api/admin/duplicates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "move", candidateId, handicapId, toPlayerId }) }).catch(() => null);
    setBusy(false);
    if (res?.ok) router.refresh(); else setErr((await res?.json().catch(() => ({})))?.error ?? "Failed.");
  }

  return (
    <div>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {players.map((p, i) => {
          const other = players[1 - i];
          return (
            <div key={p.id}
              onDragOver={(e) => { e.preventDefault(); setOver(p.id); }}
              onDragLeave={() => setOver((o) => (o === p.id ? null : o))}
              onDrop={(e) => { e.preventDefault(); setOver(null); const id = Number(e.dataTransfer.getData("text/plain")); if (id && other.handicaps.some((h) => h.id === id)) move(id, p.id); }}
              className={`rounded-xl p-2 transition-colors ${over === p.id ? "bg-amber-50 outline-dashed outline-2 outline-amber-400" : ""}`}>
              <p className="font-semibold"><Link href={`/player/${p.id}`} className="hover:underline">{p.name}</Link></p>
              <p className="text-sm text-slate-500">Born: {p.born} · Nationality: {p.nationality}</p>
              <ul className="mt-2 min-h-8 space-y-1 text-sm">
                {p.handicaps.map((h) => (
                  <li key={h.id} draggable={!busy} onDragStart={(e) => e.dataTransfer.setData("text/plain", String(h.id))}
                    className="flex cursor-grab items-start justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1 active:cursor-grabbing">
                    <span><span aria-hidden className="mr-1 text-slate-400">⠿</span><b>{h.label}</b><span className="text-slate-500"> · {h.detail}</span></span>
                    <button type="button" disabled={busy} onClick={() => move(h.id, other.id)} title={`Move to ${other.name}`} className="shrink-0 text-xs text-slate-600 underline disabled:opacity-40">move {i === 0 ? "→" : "←"}</button>
                  </li>
                ))}
                {p.handicaps.length === 0 && <li className="text-slate-400">No handicaps. Drop one here.</li>}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-slate-500">Wrongly assigned? Drag a handicap onto the other person (or use “move”). It only changes who the handicap belongs to; source, list and date stay.</p>
      {err && <p role="alert" className="mt-1 text-sm text-red-700">{err}</p>}
    </div>
  );
}
