"use client";

import Link from "next/link";
import { useState } from "react";

export default function AuthForm({ mode, next }: { mode: "login" | "register"; next: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reg = mode === "register";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, accept }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? "Something went wrong."); setBusy(false); return; }
      window.location.href = next;
    } catch {
      setError("Connection failed. Please try again."); setBusy(false);
    }
  }

  const input = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
  return (
    <form onSubmit={submit} className="mx-auto mt-6 w-full max-w-sm space-y-4 text-left">
      <label className="block text-sm font-medium">Email
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
      </label>
      <label className="block text-sm font-medium">Password
        <input type="password" required minLength={reg ? 10 : undefined} autoComplete={reg ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
        {reg && <span className="mt-1 block text-xs font-normal text-slate-500">At least 10 characters.</span>}
      </label>
      {!reg && <p className="-mt-2 text-right text-sm"><Link href="/forgot-password" className="text-brand-dark underline">Forgot your password?</Link></p>}
      {reg && (
        <label className="flex items-start gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-1" />
          <span>I accept that my email address and profile are stored and that my profile can be seen by other registered members. See the <Link href="/privacy" target="_blank" className="text-brand-dark underline">privacy notice</Link>.</span>
        </label>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800">{error}</p>}
      <button disabled={busy || (reg && !accept)} className="w-full rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
        {busy ? "…" : reg ? "Create free account" : "Log in"}
      </button>
      <p className="text-center text-sm text-slate-600">
        {reg ? <>Already registered? <Link href={`/login?next=${encodeURIComponent(next)}`} className="text-brand-dark underline">Log in</Link></>
             : <>New here? <Link href={`/register?next=${encodeURIComponent(next)}`} className="text-brand-dark underline">Create a free account</Link></>}
      </p>
    </form>
  );
}
