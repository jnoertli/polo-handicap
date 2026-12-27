"use client";
import { useState } from "react";

/** Karte als Bild teilen (WhatsApp usw. über das Teilen-Menü des Geräts), sonst als Datei speichern. */
export default function ShareCard({ playerId, name }: { playerId: number; name: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function share() {
    setBusy(true); setErr("");
    try {
      const res = await fetch(`/api/player/${playerId}/card`);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const file = new File([blob], `handicapp-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`, { type: "image/png" });
      const url = `${window.location.origin}/player/${playerId}`;
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${name} on HandicAPP – ${url}` });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setErr("Could not create the card.");
    }
    setBusy(false);
  }
  return (
    <span className="inline-flex flex-col items-start">
      <button onClick={share} disabled={busy} className="rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-semibold text-slate-800 hover:border-brand">
        {busy ? "Creating…" : "⤴ Share card"}
      </button>
      {err && <span className="mt-1 text-xs text-red-600">{err}</span>}
    </span>
  );
}
