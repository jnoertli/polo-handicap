"use client";
import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { STAGE_COLOR, STAGE_LABEL, STAGE_ORDER, type OverviewRow, type StageKey } from "@/lib/overview";
import { flag } from "@/lib/text";
import { LANG_LABEL, langFor, requestMail } from "@/lib/request-mail";

const input = "w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm";

function Edit({ r, onDone }: { r: OverviewRow; onDone: () => void }) {
  const [stage, setStage] = useState<StageKey>(r.stage);
  const [url, setUrl] = useState(r.url), [fileLink, setFileLink] = useState(r.fileLink), [mail, setMail] = useState(r.contactEmail), [next, setNext] = useState(r.nextStep);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null);
  async function save() {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/admin/overview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fipName: r.fipName, stage, url, fileLink, contactEmail: mail, nextStep: next }) }).catch(() => null);
    setBusy(false);
    if (res?.ok) { setMsg("Saved."); onDone(); } else setMsg((await res?.json().catch(() => ({})))?.error ?? "Failed.");
  }
  const [lang, setLang] = useState(langFor(r.countryCode)), [draft, setDraft] = useState(false), [copied, setCopied] = useState(false);
  const mailText = requestMail(lang, r.fipName, `${typeof window !== "undefined" ? window.location.origin : ""}/sources`);
  async function copy() {
    try { await navigator.clipboard.writeText(`${mailText.subject}\n\n${mailText.body}`); setCopied(true); } catch { setMsg("Copy failed, select the text by hand."); }
  }
  return (
    <div className="grid gap-3 bg-slate-50 p-4 sm:grid-cols-2">
      <label className="text-xs font-medium text-slate-600">Status
        <select className={input} value={stage} onChange={(e) => setStage(e.target.value as StageKey)}>
          {STAGE_ORDER.map((k) => <option key={k} value={k}>{STAGE_LABEL[k]}</option>)}
        </select>
        {r.derived && <span className="mt-1 block font-normal text-slate-500">Shown as “Imported” because a list is in the database.</span>}
      </label>
      <label className="text-xs font-medium text-slate-600">Next step<input className={input} value={next} maxLength={300} placeholder="e.g. mail the secretary, ask for Excel" onChange={(e) => setNext(e.target.value)} /></label>
      <label className="text-xs font-medium text-slate-600">Link to the list at the association<input className={input} value={url} placeholder="https://…" onChange={(e) => setUrl(e.target.value)} /></label>
      <label className="text-xs font-medium text-slate-600">Link to the stored file (your own folder)<input className={input} value={fileLink} placeholder="https://… (link only, no file is stored here)" onChange={(e) => setFileLink(e.target.value)} /></label>
      <label className="text-xs font-medium text-slate-600">Contact e-mail<input className={input} value={mail} placeholder="name@association.org" onChange={(e) => setMail(e.target.value)} /></label>
      <div className="flex items-end gap-3">
        <button disabled={busy} onClick={save} className="rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50">Save</button>
        <Link href="/admin/sources" className="text-sm text-slate-600 underline">Automatic check settings</Link>
        {msg && <span className="text-sm text-slate-600">{msg}</span>}
      </div>
      <div className="sm:col-span-2 border-t border-slate-200 pt-3">
        <button onClick={() => setDraft(!draft)} className="text-sm font-semibold underline">{draft ? "Hide request mail" : "Request mail draft"}</button>
        {draft && (
          <div className="mt-3 grid gap-2">
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
              <label>Language <select className="ml-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm" value={lang} onChange={(e) => { setLang(e.target.value as typeof lang); setCopied(false); }}>
                {(Object.keys(LANG_LABEL) as (keyof typeof LANG_LABEL)[]).map((k) => <option key={k} value={k}>{LANG_LABEL[k]}</option>)}
              </select></label>
              <button onClick={copy} className="rounded-lg bg-slate-900 px-3 py-1 text-sm font-semibold text-white">{copied ? "Copied" : "Copy"}</button>
              {mail && <a className="underline" href={`mailto:${mail}?subject=${encodeURIComponent(mailText.subject)}&body=${encodeURIComponent(mailText.body)}`}>Open in mail app</a>}
              <button onClick={() => { setStage("REQUESTED"); setNext((n) => n || "Waiting for the association's reply"); }} className="underline">Set status to “Requested” (then Save)</button>
            </div>
            <p className="text-sm font-semibold text-slate-800">{mailText.subject}</p>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700">{mailText.body}</pre>
            <p className="text-xs text-slate-500">Nothing is sent from here. Replace [name] before sending, and send it from your own mail account.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function OverviewTable({ rows }: { rows: OverviewRow[] }) {
  const router = useRouter();
  const [stage, setStage] = useState<StageKey | "ALL">("ALL");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows
      .filter((r) => (stage === "ALL" || r.stage === stage) && (!needle || `${r.countryName} ${r.short} ${r.fipName}`.toLowerCase().includes(needle)))
      .sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage) || a.countryName.localeCompare(b.countryName));
  }, [rows, stage, q]);
  const chip = (k: StageKey | "ALL", text: string) => (
    <button key={k} onClick={() => setStage(k)} className={`rounded-full border px-3 py-1 text-sm ${stage === k ? "border-brand bg-brand text-white" : "border-slate-200 bg-white"}`}>{text}</button>
  );
  const link = (href: string, text: string) => href ? <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand-dark underline">{text}</a> : null;
  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-2">
        {chip("ALL", `All (${rows.length})`)}
        {STAGE_ORDER.map((k) => chip(k, `${STAGE_LABEL[k]} (${rows.filter((r) => r.stage === k).length})`))}
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search country or association…" className="mt-3 w-full rounded-xl border border-slate-200 px-4 py-2 text-sm" />
      <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="px-3 py-2">Country</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Links</th><th className="px-3 py-2 text-right">Players</th><th className="px-3 py-2">List</th><th className="px-3 py-2"></th></tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <Fragment key={r.fipName}>
                <tr className="border-t border-slate-100 align-top">
                  <td className="px-3 py-2"><b>{flag(r.countryCode)} {r.countryName}</b><span className="block text-xs text-slate-500">{r.short || r.fipName}</span></td>
                  <td className="px-3 py-2">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STAGE_COLOR[r.stage].badge}`}>{STAGE_LABEL[r.stage]}</span>
                    {r.changed && <span className="mt-1 block text-xs font-semibold text-amber-800">Source changed</span>}
                    {r.nextStep && <span className="mt-1 block text-xs text-slate-500">Next: {r.nextStep}</span>}
                  </td>
                  <td className="px-3 py-2 text-xs"><span className="flex flex-wrap gap-x-3 gap-y-1">{link(r.url, "List")}{link(r.fileLink, "File")}{link(r.website ?? "", "Website")}{r.contactEmail && <span className="select-all text-slate-600">{r.contactEmail}</span>}</span></td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.players || ""}</td>
                  <td className="px-3 py-2 text-xs tabular-nums text-slate-500">{r.latest ?? ""}</td>
                  <td className="px-3 py-2 text-right"><button onClick={() => setOpen(open === r.fipName ? null : r.fipName)} className="text-sm underline">{open === r.fipName ? "Close" : "Edit"}</button></td>
                </tr>
                {open === r.fipName && <tr><td colSpan={6} className="p-0"><Edit r={r} onDone={() => router.refresh()} /></td></tr>}
              </Fragment>
            ))}
            {shown.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">No entries match.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
