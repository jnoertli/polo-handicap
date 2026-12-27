"use client";
import { useState } from "react";

export default function NotifyToggle({ initial, mailReady }: { initial: boolean; mailReady: boolean }) {
  const [on, setOn] = useState(initial);
  const [err, setErr] = useState("");
  async function change(v: boolean) {
    setErr("");
    const res = await fetch("/api/follow", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ notify: v }) });
    if (res.ok) setOn(v); else setErr("Could not save. Please try again.");
  }
  return (
    <label className="flex items-start gap-3 text-sm text-slate-800">
      <input type="checkbox" checked={on} onChange={(e) => change(e.target.checked)} className="mt-1 h-4 w-4 accent-[#ff5800]" />
      <span>
        <b>Email me when these change.</b> At most one summary email per day, only about the players you follow, sent to your account address. You can switch this off here or with the link in every email.
        {!mailReady && <span className="block text-amber-700">Email sending is not set up on this server yet, so nothing will be sent for now.</span>}
        {err && <span className="block text-red-600">{err}</span>}
      </span>
    </label>
  );
}
