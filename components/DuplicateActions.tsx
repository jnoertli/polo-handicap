"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DuplicateActions({ id }: { id: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function go(action: "same" | "distinct") {
    if (action === "same" && !confirm("Merge these two entries into one player? This cannot be undone.")) return;
    setBusy(true); setErr(null);
    const res = await fetch("/api/admin/duplicates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    setBusy(false);
    if (res.ok) router.refresh(); else setErr((await res.json().catch(() => ({}))).error ?? "Failed.");
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button disabled={busy} onClick={() => go("same")} className="rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">Same person: merge</button>
      <button disabled={busy} onClick={() => go("distinct")} className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium disabled:opacity-50">Different people</button>
      {err && <span role="alert" className="text-sm text-red-700">{err}</span>}
    </div>
  );
}

export function MergeNamesButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function go() {
    if (!confirm("Merge all players that have the same name (Muller = Mueller = Müller, name order ignored)?\n\nNot merged: different known birth years, different known nationalities, or two entries in the same list and category. If a name part (e.g. a second first name) is missing, they are only merged when birth year, nationality and club agree wherever known, and at least one of them is known on both sides. Suffixes like (H)/(N)/Jnr count as different names.\n\nThis cannot be undone.")) return;
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/duplicates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "names" }) });
    setBusy(false);
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? `Merged ${d.merged}. Left open: ${d.skippedBirthYear} different birth years, ${d.skippedNationality} different nationalities, ${d.skippedClub} different clubs (middle name missing), ${d.skippedUnconfirmed} middle name missing without a confirming match, ${d.skippedOther} same list and category.` : d.error ?? "Failed.");
    router.refresh();
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button disabled={busy} onClick={go} className="rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">Merge players with identical names (Muller = Mueller)</button>
      {msg && <span className="text-sm text-slate-600">{msg}</span>}
    </div>
  );
}

export function ScanButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function go() {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/duplicates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "scan" }) });
    setBusy(false);
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? `${d.created} new pairs to review.` : d.error ?? "Failed.");
    router.refresh();
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button disabled={busy} onClick={go} className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium disabled:opacity-50">Scan all players for possible duplicates</button>
      {msg && <span className="text-sm text-slate-600">{msg}</span>}
    </div>
  );
}

export function MergeAllButton({ count, conflicts }: { count: number; conflicts: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function go() {
    const text = `Merge ALL ${count} open pairs into single players?\n\nThis also merges pairs where the match is uncertain (for example same name, different nationality or unknown birth year). ` +
      `Pairs with two different known birth years (${conflicts}) are NOT merged, because they are provably different people.\n\nThis cannot be undone.`;
    if (!confirm(text)) return;
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/duplicates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "all" }) });
    setBusy(false);
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? `Merged ${d.merged}. Left open: ${d.skippedBirthYear} with different birth years, ${d.skippedOther} that could not be merged (both have a handicap in the same list and category).` : d.error ?? "Failed.");
    router.refresh();
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button disabled={busy} onClick={go} className="rounded-xl border-2 border-brand bg-white px-4 py-2 font-semibold text-brand hover:bg-orange-50 disabled:opacity-50">Merge ALL pairs ({count})</button>
      {msg && <span className="text-sm text-slate-600">{msg}</span>}
    </div>
  );
}

export function MergeSafeButton({ count }: { count: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function go() {
    if (!confirm(`Merge ${count} safe pairs? (same name, same nationality, birth year known on one side only.) This cannot be undone.`)) return;
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/duplicates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "safe" }) });
    setBusy(false);
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? `Merged ${d.merged}, left for manual review: ${d.skipped}.` : d.error ?? "Failed.");
    router.refresh();
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button disabled={busy} onClick={go} className="rounded-xl bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">Merge all safe pairs ({count})</button>
      {msg && <span className="text-sm text-slate-600">{msg}</span>}
    </div>
  );
}
