"use client";

import { useState } from "react";
import Globe, { type GlobeMarker } from "@/components/Globe";
import Modal from "@/components/Modal";

export type CountryDetail = {
  id: number;
  title: string;
  committeeName: string;
  website: string | null;
  values: { label: string; value: string }[];
  club: string | null;
  listDate: string;
  listDateLabel: string;
  sourceFile: string;
  note: string | null;
  validUntil: string | null;
  enabled: boolean | null;
  statusText: string | null;
  year: string;
  validUntilLabel: string;
  upcoming: { year: string; date: string; text: string; note: string | null } | null;
  notInForce: boolean;
  isTestData: boolean;
};

export default function PlayerGlobe({ markers, details }: { markers: (GlobeMarker & { id: number })[]; details: CountryDetail[] }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const d = details.find((x) => x.id === openId) ?? null;
  const site = d?.website && /^https?:\/\//i.test(d.website) ? d.website : null;
  return (
    <>
      <Globe markers={markers} onSelect={(m) => setOpenId(typeof m.id === "number" ? m.id : null)} />
      {d && (
        <Modal label={d.title} onClose={() => setOpenId(null)}>
          <h2 className="text-lg font-bold">{d.title}</h2>
          <p className="text-sm text-slate-500">{d.committeeName}</p>
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${d.notInForce ? "bg-amber-100 text-amber-900" : "bg-slate-900 text-white"}`}>{d.year}{d.notInForce ? " · announced" : ""}</span>
          <div className="mt-3 space-y-0.5">
            {d.values.map((v) => (
              <p key={v.label} className="leading-tight">
                <span className="text-4xl font-bold text-brand">{v.value}</span>
                {v.label && <span className="ml-2 text-sm text-slate-500">{v.label}</span>}
              </p>
            ))}
          </div>
          <dl className="mt-4 space-y-1 text-sm">
            {d.club && <div><dt className="inline text-slate-500">Club: </dt><dd className="inline font-medium">{d.club}</dd></div>}
            <div><dt className="inline text-slate-500">{d.listDateLabel}: </dt><dd className="inline">{d.listDate}</dd></div>
            <div><dt className="inline text-slate-500">Source: </dt><dd className="inline break-all">{d.sourceFile}</dd></div>
            {d.note && <p className="text-slate-600">{d.note}</p>}
            {d.validUntil && <div><dt className="inline text-slate-500">{d.validUntilLabel}: </dt><dd className="inline">{d.validUntil}</dd></div>}
            {site && (
              <div><dt className="inline text-slate-500">Committee website: </dt><dd className="inline"><a href={site} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-brand-dark underline">{site.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</a></dd></div>
            )}
          </dl>
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
            {d.enabled !== null && <span className={`rounded-full px-2.5 py-0.5 ${d.enabled ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{d.enabled ? "Eligible to play" : "Not eligible (expired)"}</span>}
            {d.statusText && <span className={`rounded-full px-2.5 py-0.5 ${/expired/i.test(d.statusText) ? "bg-amber-50 text-amber-900" : "bg-slate-100 text-slate-700"}`}>{d.statusText}</span>}
            {d.notInForce && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-900">Not yet in force</span>}
            {d.isTestData && <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-red-800">Test data</span>}
          </div>
          {d.upcoming && (
            <div className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-semibold"><span className="mr-1.5 rounded-full bg-amber-200 px-2 py-0.5 text-xs font-bold">{d.upcoming.year} · announced</span>From {d.upcoming.date}: {d.upcoming.text}</p>
              {d.upcoming.note && <p className="mt-0.5">{d.upcoming.note}</p>}
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
