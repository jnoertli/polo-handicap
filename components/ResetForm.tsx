"use client";

import Link from "next/link";
import { useState } from "react";

/** mode "forgot": E-Mail eingeben, Link anfordern. mode "reset": mit Token ein neues Passwort setzen. */
export default function ResetForm({ mode, token = "" }: { mode: "forgot" | "reset"; token?: string }) {
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const forgot = mode === "forgot";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const res = await fetch(forgot ? "/api/auth/forgot" : "/api/auth/reset", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(forgot ? { email: value } : { token, password: value }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok) {
      if (forgot) { setMsg({ ok: true, text: data.message }); setBusy(false); }
      else window.location.href = "/me";
      return;
    }
    setMsg({ ok: false, text: data?.error ?? "Connection failed. Please try again." }); setBusy(false);
  }

  const input = "mt-1 w-full rounded-xl border border-black bg-white px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
  return (
    <form onSubmit={submit} className="mx-auto mt-6 w-full max-w-sm space-y-4 text-left">
      {forgot ? (
        <label className="block text-sm font-medium">Email
          <input type="email" required autoComplete="email" value={value} onChange={(e) => setValue(e.target.value)} className={input} />
        </label>
      ) : (
        <label className="block text-sm font-medium">New password
          <input type="password" required minLength={10} autoComplete="new-password" value={value} onChange={(e) => setValue(e.target.value)} className={input} />
          <span className="mt-1 block text-xs font-normal text-black">At least 10 characters.</span>
        </label>
      )}
      {msg && <p role="status" className={`rounded-xl px-4 py-2 text-sm ${msg.ok ? "border border-black bg-white text-black" : "border-2 border-black bg-white text-black"}`}><b>{msg.ok ? "✓ " : "! "}</b>{msg.text}</p>}
      <button disabled={busy} className="w-full rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-black disabled:opacity-50">{busy ? "…" : forgot ? "Send reset link" : "Set new password"}</button>
      <p className="text-center text-sm"><Link href="/login" className="text-black underline">Back to log in</Link></p>
    </form>
  );
}
