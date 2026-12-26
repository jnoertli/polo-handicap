"use client";

import { useState } from "react";
import { CATEGORY_LABEL, displayName, formatHandicap } from "@/lib/text";
import { fitMapping } from "@/lib/import/mapping-fit";

type Cat = "GENERAL" | "MIXED" | "MEN" | "WOMEN" | "ARENA" | "MEN_ARENA" | "WOMEN_ARENA" | "AMATEUR" | "YOUTH";
const CATS: Cat[] = ["GENERAL", "MIXED", "MEN", "WOMEN", "ARENA", "MEN_ARENA", "WOMEN_ARENA", "AMATEUR", "YOUTH"];
type Mapping = {
  nameMode: "full" | "split"; nameColumn?: string; lastNameColumn?: string; firstNameColumn?: string;
  handicaps: { column: string; category: Cat }[];
  temporarySuffix?: boolean;
  surnameFirst?: boolean;
  statusCodes?: string[];
  clubColumn?: string; nationalityColumn?: string; birthColumn?: string; validUntilColumn?: string; enabledColumn?: string; statusTextColumn?: string;
};
type Committee = { id: number; country: string; countryCode: string; abbreviation: string; name: string; mapping: Mapping | null };
type Parsed = { fromDocument: boolean; sourceFile: string; headers: string[]; sample: string[][]; rowCount: number; standDate: string | null; guessed: Mapping; committees: Committee[] };
type W = { line: number; name: string; text: string };
type Preview = {
  players: number; handicaps: number; skipped: W[]; notes: W[];
  plan: { line: number; name: string; status: "linked" | "new" | "review"; detail: string }[];
  rows: { line: number; name: string; nationality: string | null; birthYear: number | null; club: string | null; handicaps: { category: string; value: number | null; status?: string; temporary?: boolean }[] }[];
};
export type FipOption = { label: string; country: string; countryCode: string; abbreviation: string; name: string; website: string };

const input = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2";
const btn = "rounded-xl bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-50";
const btn2 = "rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium disabled:opacity-50";

function ColSelect({ label, value, headers, onChange, required }: { label: string; value?: string; headers: string[]; onChange: (v?: string) => void; required?: boolean }) {
  return (
    <label className="block text-sm">
      <span className="text-slate-600">{label}{required && " *"}</span>
      <select className={input} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">{required ? "– choose –" : "– none –"}</option>
        {headers.map((h) => <option key={h} value={h}>{h}</option>)}
      </select>
    </label>
  );
}

export default function ImportWizard({ fip, onUnauthorized }: { fip: FipOption[]; onUnauthorized: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [fitNote, setFitNote] = useState<string | null>(null);
  const [committeeId, setCommitteeId] = useState<string>("new");
  const [newC, setNewC] = useState({ country: "", countryCode: "", abbreviation: "", name: "", website: "" });
  const [validFrom, setValidFrom] = useState("");
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [msg, setMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function call(step: "parse" | "preview" | "commit", extra: object = {}) {
    if (!file) return null;
    setBusy(true); setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("config", JSON.stringify({ step, ...extra }));
    try {
      const res = await fetch("/api/admin/import", { method: "POST", body: fd });
      if (res.status === 401) { onUnauthorized(); return null; }
      const data = await res.json();
      if (!res.ok) { setMsg({ kind: "error", text: data.error ?? "Failed." }); return null; }
      return data;
    } catch {
      setMsg({ kind: "error", text: "Network error. Please try again." });
      return null;
    } finally { setBusy(false); }
  }

  const committeeCfg = () =>
    committeeId === "new" ? newC : { id: Number(committeeId) };

  function pickCommittee(id: string, p: Parsed = parsed!) {
    setCommitteeId(id);
    setPreview(null);
    const c = p.committees.find((x) => String(x.id) === id);
    setFitNote(null);
    if (!c?.mapping) { setMapping(p.guessed); return; }
    // gespeicherte Zuordnung hat Vorrang, aber nur soweit die Spalten in dieser Datei vorkommen
    const fit = fitMapping(c.mapping as never, p.headers, p.guessed as never);
    if (!fit.ok) { setMapping(p.guessed); setFitNote("The saved mapping of this committee does not fit this file (name or handicap columns are missing), so the columns were guessed from the headings. Please check them."); return; }
    setMapping(fit.mapping as Mapping);
    if (fit.dropped.length || fit.added.length) setFitNote([
      fit.dropped.length ? `Not in this file, so left out of the saved mapping: ${fit.dropped.join(", ")}.` : "",
      fit.added.length ? `Added from this file's headings: ${fit.added.join(", ")}.` : "",
      "Check the columns below; the new mapping is saved when you import.",
    ].filter(Boolean).join(" "));
  }

  async function check() {
    const d = await call("parse");
    if (!d) return;
    setParsed(d); setMapping(d.guessed); setFitNote(null); setPreview(null); setDone(false);
    setValidFrom(d.standDate ?? "");
    setCommitteeId("new");
  }

  async function runPreview() {
    const d = await call("preview", { committee: committeeId === "new" ? null : { id: Number(committeeId) }, mapping });
    if (d) setPreview(d);
  }

  async function save() {
    const d = await call("commit", { committee: committeeCfg(), validFrom, note, mapping });
    if (d?.saved) {
      setDone(true);
      setMsg({ kind: "ok", text: `Saved: ${d.saved.created} new players, ${d.saved.linked} matched to existing players, ${d.saved.flagged} flagged for manual review, ${d.saved.handicaps} handicaps.` });
    }
  }

  const setM = (patch: Partial<Mapping>) => { setMapping((m) => ({ ...m!, ...patch })); setPreview(null); };
  const usedCats = new Set(mapping?.handicaps.map((h) => h.category));
  const newOk = committeeId !== "new" || (newC.country && /^[A-Za-z]{2}$/.test(newC.countryCode) && newC.name);
  const ready = !!mapping && newOk && /^\d{4}-\d{2}-\d{2}$/.test(validFrom);

  return (
    <div className="mt-4">
      <h2 className="text-lg font-semibold">Import a handicap list (.xlsx, .csv, .pdf or .docx)</h2>
      <p className="mt-1 text-sm text-slate-600">
        One list belongs to exactly one committee and counts only for that country. Nothing is written before you confirm the preview.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input type="file" accept=".xlsx,.csv,.pdf,.docx" disabled={busy}
          onChange={(e) => { setFile(e.target.files?.[0] ?? null); setParsed(null); setPreview(null); setMsg(null); setDone(false); }} />
        <button onClick={check} disabled={!file || busy} className={btn2}>Read file</button>
      </div>

      {msg && <p role="alert" className={`mt-4 whitespace-pre-line rounded-xl p-4 ${msg.kind === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"}`}>{msg.text}</p>}

      {parsed && mapping && !done && (
        <div className="mt-6 space-y-8">
          <section>
            <h3 className="font-semibold">1. Committee</h3>
            <select className={`${input} mt-2`} value={committeeId} onChange={(e) => pickCommittee(e.target.value)}>
              <option value="new">+ New committee</option>
              {parsed.committees.map((c) => <option key={c.id} value={c.id}>{c.country} – {c.name}{c.mapping ? " (mapping saved)" : ""}</option>)}
            </select>
            {committeeId === "new" && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm sm:col-span-2"><span className="text-slate-600">Prefill from FIP directory</span>
                  <select className={input} defaultValue="" onChange={(e) => { const o = fip[Number(e.target.value)]; if (o) setNewC({ country: o.country, countryCode: o.countryCode, abbreviation: o.abbreviation, name: o.name, website: o.website }); }}>
                    <option value="">– optional –</option>
                    {fip.map((o, i) => <option key={i} value={i}>{o.label}</option>)}
                  </select></label>
                <label className="block text-sm"><span className="text-slate-600">Country *</span><input className={input} value={newC.country} onChange={(e) => setNewC({ ...newC, country: e.target.value })} /></label>
                <label className="block text-sm"><span className="text-slate-600">ISO code (2 letters) *</span><input className={input} maxLength={2} value={newC.countryCode} onChange={(e) => setNewC({ ...newC, countryCode: e.target.value.toUpperCase() })} /></label>
                <label className="block text-sm"><span className="text-slate-600">Committee name *</span><input className={input} value={newC.name} onChange={(e) => setNewC({ ...newC, name: e.target.value })} /></label>
                <label className="block text-sm"><span className="text-slate-600">Abbreviation</span><input className={input} value={newC.abbreviation} onChange={(e) => setNewC({ ...newC, abbreviation: e.target.value })} /></label>
                <label className="block text-sm sm:col-span-2"><span className="text-slate-600">Website</span><input className={input} value={newC.website} onChange={(e) => setNewC({ ...newC, website: e.target.value })} /></label>
              </div>
            )}
            <label className="mt-4 block text-sm"><span className="text-slate-600">List valid from * {parsed.standDate ? "(taken from “Stand:” in the file)" : "(not stated in the file, please enter the date the committee gives)"}</span>
              <input type="date" className={`${input} max-w-xs`} value={validFrom} onChange={(e) => { setValidFrom(e.target.value); }} /></label>
            <label className="mt-4 block text-sm"><span className="text-slate-600">Note on this list (optional, shown on player pages, e.g. “Announced for the 2027 season”)</span>
              <input className={input} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></label>
            <p className="mt-2 text-sm text-slate-500">Source stored with every handicap: <b>{parsed.sourceFile}</b></p>
          </section>

          <section>
            <h3 className="font-semibold">2. Columns <span className="font-normal text-slate-500">({parsed.rowCount} rows found)</span></h3>
            {fitNote && <p role="status" className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{fitNote}</p>}
            <div className="mt-2 flex gap-4 text-sm">
              <label><input type="radio" checked={mapping.nameMode === "full"} onChange={() => setM({ nameMode: "full" })} /> One name column</label>
              <label><input type="radio" checked={mapping.nameMode === "split"} onChange={() => setM({ nameMode: "split" })} /> Surname + given name</label>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {mapping.nameMode === "full" ? (
                <div>
                  <ColSelect label="Name" required value={mapping.nameColumn} headers={parsed.headers} onChange={(v) => setM({ nameColumn: v })} />
                  <label className="mt-1 block text-sm text-slate-600"><input type="checkbox" checked={!!mapping.surnameFirst} onChange={(e) => setM({ surnameFirst: e.target.checked })} /> Surname comes first (“Müller Pierandrea”)</label>
                </div>
              ) : (<>
                <ColSelect label="Surname" required value={mapping.lastNameColumn} headers={parsed.headers} onChange={(v) => setM({ lastNameColumn: v })} />
                <ColSelect label="Given name" required value={mapping.firstNameColumn} headers={parsed.headers} onChange={(v) => setM({ firstNameColumn: v })} />
              </>)}
              <ColSelect label="Club" value={mapping.clubColumn} headers={parsed.headers} onChange={(v) => setM({ clubColumn: v })} />
              <ColSelect label="Nationality" value={mapping.nationalityColumn} headers={parsed.headers} onChange={(v) => setM({ nationalityColumn: v })} />
              <ColSelect label="Birth date / year" value={mapping.birthColumn} headers={parsed.headers} onChange={(v) => setM({ birthColumn: v })} />
              <ColSelect label="Valid until" value={mapping.validUntilColumn} headers={parsed.headers} onChange={(v) => setM({ validUntilColumn: v })} />
              <ColSelect label="Eligible (yes/no)" value={mapping.enabledColumn} headers={parsed.headers} onChange={(v) => setM({ enabledColumn: v })} />
              <ColSelect label="Handicap status (text)" value={mapping.statusTextColumn} headers={parsed.headers} onChange={(v) => setM({ statusTextColumn: v })} />
            </div>

            <h4 className="mt-5 text-sm font-medium">Handicap columns *</h4>
            <p className="text-sm text-slate-500">Choose which category each column stands for. “General” = the list does not say men/women/mixed.</p>
            <div className="mt-2 space-y-2">
              {mapping.handicaps.map((h, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <select className={`${input} max-w-xs`} value={h.column} onChange={(e) => setM({ handicaps: mapping.handicaps.map((x, k) => k === i ? { ...x, column: e.target.value } : x) })}>
                    {parsed.headers.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <span className="text-sm text-slate-500">is</span>
                  <select className={`${input} max-w-[10rem]`} value={h.category} onChange={(e) => setM({ handicaps: mapping.handicaps.map((x, k) => k === i ? { ...x, category: e.target.value as Cat } : x) })}>
                    {CATS.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
                  </select>
                  <button className="text-sm text-slate-500 underline" onClick={() => setM({ handicaps: mapping.handicaps.filter((_, k) => k !== i) })}>remove</button>
                </div>
              ))}
              <label className="mt-2 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={!!mapping.temporarySuffix} onChange={(e) => setM({ temporarySuffix: e.target.checked })} /> <span>Values ending with “T” (e.g. “-1T”) are temporary handicaps – store them, marked as temporary</span></label>
              <label className="mt-2 block text-sm">
                <span className="text-slate-700">Status codes to keep instead of a value (optional, comma separated, e.g. NR, NC, SNP)</span>
                <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm" placeholder="NR, NC, SNP" value={(mapping.statusCodes ?? []).join(", ")}
                  onChange={(e) => setM({ statusCodes: e.target.value.split(/[ ,;]+/).map((c) => c.trim().toUpperCase()).filter(Boolean).slice(0, 10) })} />
                <span className="text-xs text-slate-500">Stored exactly as written in the list. The meaning is defined by the association; no number is assumed.</span>
              </label>
              <button className={btn2} onClick={() => { const c = CATS.find((x) => !usedCats.has(x)); if (c) setM({ handicaps: [...mapping.handicaps, { column: parsed.headers[0], category: c }] }); }} disabled={usedCats.size >= CATS.length}>+ Add handicap column</button>
            </div>

            {parsed.fromDocument && (
              <p className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                The table was extracted from a PDF/Word document. Please check the whole table below against your original (names, values, columns) before continuing. Cells that were merged or shifted in the source can be wrong.
              </p>
            )}
            <div className="mt-5 max-h-96 overflow-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500"><tr>{parsed.headers.map((h) => <th key={h} className="px-2 py-1">{h}</th>)}</tr></thead>
                <tbody>{parsed.sample.map((r, i) => <tr key={i} className="border-t border-slate-100">{r.map((c, k) => <td key={k} className="px-2 py-1">{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </section>

          <button onClick={runPreview} disabled={!ready || busy} className={btn}>Check list (preview)</button>
        </div>
      )}

      {preview && !done && (
        <section className="mt-8">
          <h3 className="font-semibold">3. Preview</h3>
          <p className="mt-1 text-sm">
            {preview.players} players, {preview.handicaps} handicaps ·{" "}
            {preview.plan.filter((p) => p.status === "linked").length} matched to existing players ·{" "}
            {preview.plan.filter((p) => p.status === "new").length} new ·{" "}
            <b>{preview.plan.filter((p) => p.status === "review").length} new, flagged for manual review</b>
          </p>

          {preview.skipped.length > 0 && (
            <div className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
              <b>{preview.skipped.length} rows will NOT be imported:</b>
              <ul className="mt-1 list-disc pl-5">{preview.skipped.map((w, i) => <li key={i}>Line {w.line}, {w.name}: {w.text}</li>)}</ul>
            </div>
          )}
          {preview.notes.length > 0 && (
            <div className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
              <b>Notes:</b>
              <ul className="mt-1 list-disc pl-5">{preview.notes.map((w, i) => <li key={i}>Line {w.line}, {w.name}: {w.text}</li>)}</ul>
            </div>
          )}

          <div className="mt-4 max-h-[28rem] overflow-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-50 text-slate-500"><tr>
                <th className="px-3 py-2">Name</th><th className="px-3 py-2">Nat.</th><th className="px-3 py-2">Club</th><th className="px-3 py-2">Handicap</th><th className="px-3 py-2">Player</th>
              </tr></thead>
              <tbody>
                {preview.rows.slice(0, 300).map((r, i) => (
                  <tr key={r.line} className="border-t border-slate-100">
                    <td className="px-3 py-2">{displayName(r.name)}{r.birthYear ? ` (${r.birthYear})` : ""}</td>
                    <td className="px-3 py-2">{r.nationality ?? "–"}</td>
                    <td className="px-3 py-2">{r.club ?? "–"}</td>
                    <td className="px-3 py-2">{r.handicaps.map((h) => `${h.status ?? (h.value === null ? "" : formatHandicap(h.value))}${h.temporary ? " (temporary)" : ""}${CATEGORY_LABEL[h.category as Cat] ? " " + CATEGORY_LABEL[h.category as Cat] : ""}`).join(" · ")}</td>
                    <td className={`px-3 py-2 ${preview.plan[i].status === "review" ? "font-medium text-amber-800" : "text-slate-500"}`}>{preview.plan[i].detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {preview.rows.length > 300 && <p className="mt-2 text-sm text-slate-500">Showing the first 300 of {preview.rows.length} rows. Warnings above cover all rows.</p>}
          <button onClick={save} disabled={busy} className={`${btn} mt-5`}>{busy ? "Saving…" : `Save ${preview.players} players to the database`}</button>
          {msg && <p role="alert" className={`mt-4 whitespace-pre-line rounded-xl p-4 ${msg.kind === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"}`}>{msg.text}</p>}
        </section>
      )}
    </div>
  );
}
