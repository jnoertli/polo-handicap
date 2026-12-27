"use client";
import { useState } from "react";

export default function FollowButton({ playerId, initial }: { playerId: number; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function toggle() {
    setBusy(true); setErr("");
    const res = await fetch("/api/follow", { method: on ? "DELETE" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ playerId }) });
    setBusy(false);
    if (res.ok) setOn(!on); else setErr((await res.json().catch(() => null))?.error ?? "Something went wrong.");
  }
  return (
    <span className="inline-flex flex-col items-start">
      <button onClick={toggle} disabled={busy} aria-pressed={on}
        className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-800 hover:border-brand"}`}>
        {on ? "★ Following" : "☆ Follow"}
      </button>
      {err && <span className="mt-1 text-xs text-red-600">{err}</span>}
    </span>
  );
}
