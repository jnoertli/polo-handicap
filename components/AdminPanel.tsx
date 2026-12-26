"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ImportWizard, { type FipOption } from "./ImportWizard";

export default function AdminPanel({ signedIn, fip }: { signedIn: boolean; fip: FipOption[] }) {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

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
        <div className="flex gap-4 text-sm"><Link href="/admin" className="font-medium">Import</Link><Link href="/admin/duplicates" className="text-slate-600 underline">Review duplicates</Link><Link href="/admin/overview" className="text-slate-600 underline">Lists overview</Link><Link href="/admin/sources" className="text-slate-600 underline">Sources</Link><Link href="/admin/pending" className="text-slate-600 underline">Pending updates</Link><Link href="/admin/users" className="text-slate-600 underline">Accounts</Link><Link href="/admin/lists" className="text-slate-600 underline">Lists</Link><Link href="/admin/update" className="text-slate-600 underline">Quick update</Link><Link href="/admin/split" className="text-slate-600 underline">Split player</Link><Link href="/admin/suspects" className="text-slate-600 underline">Suspects</Link></div>
        <button onClick={logout} className="text-sm text-slate-500 underline">Sign out</button>
      </div>
      <ImportWizard fip={fip} onUnauthorized={() => router.refresh()} />
    </div>
  );
}
