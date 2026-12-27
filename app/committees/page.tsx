import type { Metadata } from "next";
import Link from "next/link";
import InfoPage from "@/components/InfoPage";
import { listCommittees } from "@/lib/browse";
import { flag } from "@/lib/text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Browse by country – HandicAPP" };

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export default async function Committees() {
  const rows = await listCommittees().catch(() => []);
  return (
    <InfoPage title="Browse by country" next="/committees">
      <p>Every handicap list we hold, by national committee. Open a committee to see its clubs and, after a free sign-up, its players.</p>
      {rows.length === 0 ? <p>No lists yet.</p> : (
        <ul className="grid gap-3 sm:grid-cols-2 !ml-0">
          {rows.map((c) => (
            <li key={c.id} className="!ml-0 !list-none">
              <Link href={`/committee/${c.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 !no-underline shadow-sm hover:border-brand">
                <span className="text-lg font-semibold text-slate-900">{flag(c.countryCode)} {c.abbreviation || c.country}</span>
                <span className="block text-sm text-slate-500">{c.name}</span>
                <span className="mt-2 block text-sm text-slate-700">{c.players.toLocaleString("en")} {c.players === 1 ? "player" : "players"} · list from {fmt(c.listDate)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </InfoPage>
  );
}
