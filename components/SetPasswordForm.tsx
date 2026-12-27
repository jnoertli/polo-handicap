"use client";

import { useState } from "react";

export default function SetPasswordForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/users", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) { setMsg({ ok: true, text: `Password changed for ${email}.` }); setPassword(""); }
    else setMsg({ ok: false, text: data?.error ?? "Connection failed. Please try again." });
  }

  const input = "mt-1 w-full rounded-xl border border-black bg-white px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
  return (
    <form onSubmit={submit} className="mt-6 max-w-sm space-y-4">
      <label className="block text-sm font-medium">Email of the account
        <input type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
      </label>
      <label className="block text-sm font-medium">New password
        <input type="text" required minLength={10} autoComplete="off" spellCheck={false} value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
        <span className="mt-1 block text-xs font-normal text-black">At least 10 characters. Shown in plain text so you can check it. Only a hash is stored.</span>
      </label>
      {msg && <p role="status" className={`rounded-xl px-4 py-2 text-sm ${msg.ok ? "border border-black bg-white text-black" : "border border-black bg-white text-black"}`}>{msg.text}</p>}
      <button disabled={busy} className="rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-black disabled:opacity-50">{busy ? "…" : "Set password"}</button>
    </form>
  );
}
