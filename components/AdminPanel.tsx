"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORY_LABEL, displayName, formatHandicap } from "@/lib/text";

type Preview = {
  committee: string; country: string; sourceFile: string; validFrom: string; players: number; handicaps: number;
  rows: { name: string; nationality: string | null; club: string | null; validUntil: string | null; enabled: boolean | null; handicaps: { category: string; value: number }[] }[];
};

export default function AdminPanel({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMessage(null);
    const res = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    setBusy(false);
    if (res.ok) { setPw(""); router.refresh(); return; }
    setMessage({ kind: "error", text: res.status === 429 ? "Too many attempts. Wait a minute." : "Wrong password." });
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.refresh();
  }

  async function send(commit: boolean) {
    if (!file) return;
    setBusy(true); setMessage(null);
    const fd = new FormData();
    fd.append("file", file);
    if (commit) fd.append("commit", "1");
    try {
      const res = await fetch("/api/admin/import", { method: "POST", body: fd });
      const data = await res.json();
      if (res.status === 401) { router.refresh(); return; }
      if (!res.ok) { setMessage({ kind: "error", text: data.error ?? "Failed." }); if (!commit) setPreview(null); return; }
      setPreview(data.preview);
      if (data.saved) {
        setDone(true);
        setMessage({ kind: "ok", text: `Saved: ${data.saved.created} new players, ${data.saved.reused} existing, ${data.saved.flagged} flagged for review, ${data.saved.handicaps} handicaps.` });
      }
    } catch {
      setMessage({ kind: "error", text: "Network error. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  if (!signedIn) {
    return (
      <form onSubmit={login} className="mt-4 max-w-sm space-y-3">
        <label className="block text-sm font-medium" htmlFor="pw">Password</label>
        <input id="pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password"
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3" />
        <button disabled={busy || !pw} className="rounded-xl bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">Sign in</button>
        {message && <p role="alert" className="text-red-700">{message.text}</p>}
      </form>
    );
  }

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Import AAP list (.xlsx)</h2>
        <button onClick={logout} className="text-sm text-slate-500 underline">Sign out</button>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Expected columns: Name, Nationalität, Geburtsdatum, Club, HCP General, HCP Femenino, Gültig bis, Habilitado, and a source line with “Stand: DD.MM.YYYY”.
        First check the preview, then save. Nothing is written before you confirm.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input type="file" accept=".xlsx" disabled={busy || done}
          onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreview(null); setMessage(null); setDone(false); }} />
        <button onClick={() => send(false)} disabled={!file || busy || done}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium disabled:opacity-50">Check file</button>
      </div>

      {message && (
        <p role="alert" className={`mt-4 whitespace-pre-line rounded-xl p-4 ${message.kind === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"}`}>{message.text}</p>
      )}

      {preview && (
        <section className="mt-6">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
            <div><dt className="text-slate-500">Committee</dt><dd className="font-medium">{preview.committee}</dd></div>
            <div><dt className="text-slate-500">Valid from</dt><dd className="font-medium">{preview.validFrom}</dd></div>
            <div><dt className="text-slate-500">Players</dt><dd className="font-medium">{preview.players}</dd></div>
            <div><dt className="text-slate-500">Handicaps</dt><dd className="font-medium">{preview.handicaps}</dd></div>
          </dl>
          <p className="mt-2 text-sm text-slate-500">Source stored with every handicap: <b>{preview.sourceFile}</b></p>

          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500"><tr>
                <th className="px-3 py-2">Name</th><th className="px-3 py-2">Nationality</th><th className="px-3 py-2">Club</th>
                <th className="px-3 py-2">Handicap</th><th className="px-3 py-2">Valid until</th><th className="px-3 py-2">Eligible</th>
              </tr></thead>
              <tbody>
                {preview.rows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="px-3 py-2">{displayName(r.name)}</td>
                    <td className="px-3 py-2">{r.nationality ?? "–"}</td>
                    <td className="px-3 py-2">{r.club ?? "–"}</td>
                    <td className="px-3 py-2">{r.handicaps.map((h) => `${formatHandicap(h.value)}${CATEGORY_LABEL[h.category] ? " " + CATEGORY_LABEL[h.category] : ""}`).join(" · ") || "–"}</td>
                    <td className="px-3 py-2">{r.validUntil ?? "–"}</td>
                    <td className="px-3 py-2">{r.enabled === null ? "–" : r.enabled ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!done && (
            <button onClick={() => send(true)} disabled={busy}
              className="mt-5 rounded-xl bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
              Save {preview.players} players to the database
            </button>
          )}
        </section>
      )}
    </div>
  );
}
