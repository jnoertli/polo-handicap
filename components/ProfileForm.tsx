"use client";

import { useState } from "react";
import { flag } from "@/lib/text";

import { OTHER_ROLES } from "@/lib/profile-roles";

type Props = {
  initial: { displayName: string; kind: "PLAYER" | "OTHER"; otherRole: string; role: "PROFESSIONAL" | "PATRON" | null; countries: string[]; team: string; bio: string; contact: string; phone: string; listed: boolean };
  countries: { code: string; name: string }[];
  profileId: number | null;
  photoVersion: number | null;
};

/** Verkleinert ein Bild im Browser auf ein quadratisches JPEG (320 px, mittig zugeschnitten). */
async function toJpeg(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height), size = Math.min(320, s);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  c.getContext("2d")!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("fail"))), "image/jpeg", 0.85));
}

export default function ProfileForm({ initial, countries, profileId, photoVersion }: Props) {
  const [f, setF] = useState(initial);
  const [pick, setPick] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Profilbild: "keep" = unverändert, Blob = neues Bild (wird nach dem Speichern hochgeladen), "remove" = löschen
  const [photo, setPhoto] = useState<Blob | "remove" | "keep">("keep");
  const [preview, setPreview] = useState<string | null>(profileId && photoVersion !== null ? `/api/profile/photo/${profileId}?v=${photoVersion}` : null);
  const names = new Map(countries.map((c) => [c.code, c.name]));
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const res = await fetch("/api/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(f) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok && photo !== "keep") {
      const pr = await fetch("/api/profile/photo", photo === "remove" ? { method: "DELETE" } : { method: "PUT", headers: { "content-type": "image/jpeg" }, body: photo }).catch(() => null);
      if (!pr?.ok) { setBusy(false); const d = await pr?.json().catch(() => ({})); setMsg({ ok: false, text: `Profile saved, but the picture failed: ${d?.error ?? "please try again."}` }); setPhoto("keep"); return; }
      setPhoto("keep");
    }
    setBusy(false);
    if (res?.ok) { setMsg({ ok: true, text: "Saved." }); if (!profileId) window.location.href = `/u/${data.id}`; }
    else setMsg({ ok: false, text: data?.error ?? "Saving failed. Please try again." });
  }

  async function remove() {
    if (!confirm("Delete your account and profile permanently? This cannot be undone.")) return;
    const res = await fetch("/api/account", { method: "DELETE" });
    if (res.ok) window.location.href = "/";
  }

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const blob = await toJpeg(file);
      setPhoto(blob); setPreview(URL.createObjectURL(blob)); setMsg(null);
    } catch { setMsg({ ok: false, text: "This picture could not be read. Please choose a JPG or PNG." }); }
  }

  const input = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
  return (
    <form onSubmit={save} className="mx-auto mt-6 w-full max-w-lg space-y-5 text-left">
      <div className="flex items-center gap-4">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Your profile picture" width={80} height={80} className="h-20 w-20 rounded-full border border-slate-200 object-cover" />
        ) : (
          <span aria-hidden className="flex h-20 w-20 items-center justify-center rounded-full border border-dashed border-slate-300 text-2xl text-slate-400">+</span>
        )}
        <div className="text-sm">
          <p className="font-medium">Profile picture <span className="font-normal text-slate-500">(optional)</span></p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <label className="cursor-pointer rounded-full border border-slate-200 bg-white px-4 py-1.5 font-medium text-slate-700 hover:border-brand">
              {preview ? "Change picture" : "Upload picture"}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pickPhoto} className="sr-only" />
            </label>
            {preview && <button type="button" onClick={() => { setPhoto("remove"); setPreview(null); }} className="text-slate-500 underline hover:text-red-700">Remove</button>}
          </div>
          <p className="mt-1 text-xs text-slate-500">Visible only to logged-in members. Saved when you press “Save profile”.</p>
        </div>
      </div>

      <label className="block text-sm font-medium">Name
        <input required maxLength={60} value={f.displayName} onChange={(e) => set("displayName", e.target.value)} className={input} />
      </label>

      <fieldset>
        <legend className="text-sm font-medium">I’m a…</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {([["PLAYER", "Player"], ["OTHER", "Other"]] as const).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={f.kind === k} onClick={() => set("kind", k)}
              className={`rounded-full border px-4 py-2 text-sm font-medium ${f.kind === k ? "border-brand bg-brand text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand"}`}>{l}</button>
          ))}
        </div>
      </fieldset>

      {f.kind === "PLAYER" ? (
        <fieldset>
          <legend className="text-sm font-medium">I play as</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {([["PROFESSIONAL", "Professional"], ["PATRON", "Patron / Amateur"]] as const).map(([k, l]) => (
              <button key={k} type="button" aria-pressed={f.role === k} onClick={() => set("role", f.role === k ? null : k)}
                className={`rounded-full border px-4 py-2 text-sm font-medium ${f.role === k ? "border-brand bg-brand text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand"}`}>{l}</button>
            ))}
          </div>
        </fieldset>
      ) : (
        <label className="block text-sm font-medium">Specify
          <select required value={f.otherRole} onChange={(e) => set("otherRole", e.target.value)} className={input}>
            <option value="">Choose your role…</option>
            {OTHER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
      )}

      <div>
        <p className="text-sm font-medium">{f.kind === "PLAYER" ? "Countries where I play polo" : "Countries where I’m active in polo"}</p>
        <div className="mt-1 flex gap-2">
          <select value={pick} onChange={(e) => setPick(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-3" aria-label="Add a country">
            <option value="">Add a country…</option>
            {countries.filter((c) => !f.countries.includes(c.code)).map((c) => <option key={c.code} value={c.code}>{flag(c.code)} {c.name}</option>)}
          </select>
          <button type="button" disabled={!pick} onClick={() => { set("countries", [...f.countries, pick]); setPick(""); }}
            className="rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-40">Add</button>
        </div>
        <ul className="mt-2 flex flex-wrap gap-2">
          {f.countries.map((c) => (
            <li key={c} className="flex items-center gap-1 rounded-full border border-slate-200 bg-white py-1 pl-3 pr-1 text-sm">
              {flag(c)} {names.get(c) ?? c}
              <button type="button" aria-label={`Remove ${names.get(c) ?? c}`} onClick={() => set("countries", f.countries.filter((x) => x !== c))} className="rounded-full px-2 text-slate-500 hover:bg-slate-100">×</button>
            </li>
          ))}
        </ul>
      </div>

      <label className="block text-sm font-medium">{f.kind === "PLAYER" ? "Team" : "Team / organisation"}
        <input maxLength={80} value={f.team} onChange={(e) => set("team", e.target.value)} placeholder="e.g. your team or club" className={input} />
      </label>
      <label className="block text-sm font-medium">About me <span className="font-normal text-slate-500">(optional)</span>
        <textarea maxLength={600} rows={4} value={f.bio} onChange={(e) => set("bio", e.target.value)} className={input} />
      </label>
      <label className="block text-sm font-medium">How others can reach me <span className="font-normal text-slate-500">(optional, e.g. Instagram or email)</span>
        <input maxLength={120} value={f.contact} onChange={(e) => set("contact", e.target.value)} className={input} />
      </label>
      <label className="block text-sm font-medium">Phone number <span className="font-normal text-slate-500">(optional, with country code, e.g. +41 79 123 45 67 – to connect via WhatsApp)</span>
        <input type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+41 79 123 45 67" className={input} />
        <span className="mt-1 block text-xs font-normal text-slate-500">Visible only to logged-in members.</span>
      </label>
      <label className="flex items-start gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={f.listed} onChange={(e) => set("listed", e.target.checked)} className="mt-1" />
        <span>Show my profile in the member directory. Profiles are only visible to logged-in members.</span>
      </label>

      {msg && <p role="status" className={`rounded-xl px-4 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{msg.text}</p>}
      <button disabled={busy} className="w-full rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">{busy ? "…" : "Save profile"}</button>
      <p className="pt-4 text-center text-sm"><button type="button" onClick={remove} className="text-slate-500 underline hover:text-red-700">Delete my account</button></p>
    </form>
  );
}
