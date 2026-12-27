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
          <p className="text-sm text-black">{d.committeeName}</p>
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${d.notInForce ? "border border-brand bg-white text-black" : "bg-black text-white"}`}>{d.year}{d.notInForce ? " · announced" : ""}</span>
          <div className="mt-3 space-y-0.5">
            {d.values.map((v) => (
              <p key={v.label} className="leading-tight">
                <span className="text-4xl font-bold text-brand">{v.value}</span>
                {v.label && <span className="ml-2 text-sm text-black">{v.label}</span>}
              </p>
            ))}
          </div>
          <dl className="mt-4 space-y-1 text-sm">
            {d.club && <div><dt className="inline text-black">Club: </dt><dd className="inline font-medium">{d.club}</dd></div>}
            <div><dt className="inline text-black">{d.listDateLabel}: </dt><dd className="inline">{d.listDate}</dd></div>
            <div><dt className="inline text-black">Source: </dt><dd className="inline break-all">{d.sourceFile}</dd></div>
            {d.note && <p className="text-black">{d.note}</p>}
            {d.validUntil && <div><dt className="inline text-black">{d.validUntilLabel}: </dt><dd className="inline">{d.validUntil}</dd></div>}
            {site && (
              <div><dt className="inline text-black">Committee website: </dt><dd className="inline"><a href={site} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-black underline">{site.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</a></dd></div>
            )}
          </dl>
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
            {d.enabled !== null && <span className={`rounded-full px-2.5 py-0.5 ${d.enabled ? "border border-black bg-white text-black" : "bg-white text-black"}`}>{d.enabled ? "Eligible to play" : "Not eligible (expired)"}</span>}
            {d.statusText && <span className={`rounded-full px-2.5 py-0.5 ${/expired/i.test(d.statusText) ? "border border-brand bg-white text-black" : "bg-white text-black"}`}>{d.statusText}</span>}
            {d.notInForce && <span className="rounded-full border border-brand bg-white px-2.5 py-0.5 text-black">Not yet in force</span>}
            {d.isTestData && <span className="rounded-full border border-black bg-white px-2.5 py-0.5 text-black">Test data</span>}
          </div>
          {d.upcoming && (
            <div className="mt-4 rounded-xl border border-brand bg-white p-3 text-sm text-black">
              <p className="font-semibold"><span className="mr-1.5 rounded-full border border-brand bg-white px-2 py-0.5 text-xs font-bold">{d.upcoming.year} · announced</span>From {d.upcoming.date}: {d.upcoming.text}</p>
              {d.upcoming.note && <p className="mt-0.5">{d.upcoming.note}</p>}
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
