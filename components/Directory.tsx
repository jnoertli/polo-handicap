"use client";

import { useEffect, useMemo, useState } from "react";
import Globe, { type GlobeMarker } from "@/components/Globe";
import type { DirectoryEntry } from "@/lib/fip";
import { flag } from "@/lib/text";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "A", label: "Full A" },
  { key: "B", label: "Full B" },
  { key: "C", label: "Full C" },
  { key: "corresponding", label: "Corresponding" },
  { key: "contact", label: "Contact" },
] as const;

function safeUrl(u: string | null): string | null {
  return u && /^https?:\/\//i.test(u) ? u : null;
}

export default function Directory({
  entries, source, retrievedAt, statedCount, withHandicaps,
}: {
  entries: DirectoryEntry[];
  source: string;
  retrievedAt: string;
  statedCount: number | null;
  /** ISO-Länderkürzel, für die HandicAPP Handicap-Listen hat. */
  withHandicaps: string[];
}) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [openId, setOpenId] = useState<string | number | null>(null);
  const opened = entries.find((e) => e.id === openId) ?? null;
  useEffect(() => {
    if (!opened) return;
    const k = (ev: KeyboardEvent) => { if (ev.key === "Escape") setOpenId(null); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [opened]);
  const hasLists = useMemo(() => new Set(withHandicaps), [withHandicaps]);

  const markers: GlobeMarker[] = useMemo(
    () => entries.filter((e) => e.countryCode).map((e) => ({ id: e.id, code: e.countryCode!, flag: flag(e.countryCode), label: e.short, rank: e.rank })),
    [entries],
  );

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter === "corresponding" || filter === "contact") { if (e.status !== filter) return false; }
      else if (filter !== "all" && !(e.status === "full" && e.category === filter)) return false;
      if (!n) return true;
      return [e.name, e.countryName, e.short, e.person ?? "", e.address ?? ""].some((v) => v.toLowerCase().includes(n));
    });
  }, [entries, q, filter]);

  const count = (k: string) =>
    k === "all" ? entries.length
    : k === "corresponding" || k === "contact" ? entries.filter((e) => e.status === k).length
    : entries.filter((e) => e.status === "full" && e.category === k).length;

  return (
    <div className="text-left">
      <p className="mx-auto max-w-xl text-center text-slate-600">
        The national polo associations that are members of the Federation of International Polo (FIP). Drag the globe to explore and click an association for details.
      </p>

      <div className="mt-6">
        <Globe markers={markers} onSelect={(m) => setOpenId(m.id ?? null)} center={[-15, 25]} label={`Globe with ${markers.length} FIP member associations`} />
      </div>
      <p className="mt-3 text-center text-xs text-slate-500">
        Labels show the association’s abbreviation where it is known to us, otherwise the country code.
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by membership">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${filter === f.key ? "border-brand bg-brand text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand"}`}
          >
            {f.label} <span className="opacity-70">{count(f.key)}</span>
          </button>
        ))}
      </div>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Filter by country, association or person…"
        aria-label="Filter associations"
        className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
      />

      <ul className="mt-5 grid gap-4 sm:grid-cols-2">
        {shown.map((e) => {
          return (
            <li key={e.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <EntryDetails e={e} hasLists={hasLists} />
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="mt-6 text-center text-slate-500">No associations match your filter.</p>}

      <p className="mt-8 text-center text-xs leading-relaxed text-slate-500">
        Source: Federation of International Polo (FIP), <a href={source} target="_blank" rel="noopener noreferrer" className="underline">{source.replace("https://", "")}</a>, retrieved {retrievedAt}.
        {statedCount !== null && statedCount !== entries.length && <> The page states {statedCount} members but lists {entries.length} entries; we show what is listed.</>}
        {" "}Contact details are shown as published by the FIP and may be out of date.
      </p>
      {opened && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={() => setOpenId(null)}>
          <div role="dialog" aria-modal="true" aria-label={opened.name} className="relative max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-md sm:rounded-2xl" onClick={(ev) => ev.stopPropagation()}>
            <button onClick={() => setOpenId(null)} aria-label="Close" className="absolute right-3 top-3 rounded-full p-1.5 text-xl leading-none text-slate-500 hover:bg-slate-100">×</button>
            <div className="pr-8"><EntryDetails e={opened} hasLists={hasLists} /></div>
          </div>
        </div>
      )}
    </div>
  );
}

function EntryDetails({ e, hasLists }: { e: DirectoryEntry; hasLists: Set<string> }) {
  const site = safeUrl(e.website);
  return (
    <>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold leading-snug">{flag(e.countryCode)} {e.countryName}</h3>
            <p className="text-sm text-slate-600">{e.name}</p>
          </div>
          <span className="shrink-0 rounded-md bg-slate-900 px-2 py-1 text-xs font-bold text-white">{e.short}</span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-semibold">
          <span className={`rounded-full px-2.5 py-0.5 ${e.status === "full" ? "bg-brand/10 text-brand-dark" : "bg-slate-100 text-slate-600"}`}>{e.statusLabel}</span>
          {e.zone && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600">Zone {e.zone}</span>}
          {e.countryCode && hasLists.has(e.countryCode) && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-800">Handicaps on HandicAPP</span>
          )}
        </div>

        <dl className="mt-3 space-y-1 text-sm">
          {e.person && <div><dt className="inline text-slate-500">{e.role ?? "Contact"}: </dt><dd className="inline font-medium">{e.person}</dd></div>}
          {e.address && <div><dt className="inline text-slate-500">Address: </dt><dd className="inline">{e.address}</dd></div>}
          {site && (
            <div>
              <dt className="inline text-slate-500">Website: </dt>
              <dd className="inline"><a href={site} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-brand-dark underline">{site.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</a></dd>
            </div>
          )}
          {!e.person && !e.address && !site && <p className="text-slate-400">No further details published.</p>}
        </dl>
    </>
  );
}
