import ShareCard from "@/components/ShareCard";
import type { Metadata } from "next";
import FollowButton from "@/components/FollowButton";
import { prisma } from "@/lib/prisma";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import SearchBox from "@/components/SearchBox";
import { Wordmark } from "@/components/Logo";
import PlayerGlobe, { type CountryDetail } from "@/components/PlayerGlobe";
import AccountNav from "@/components/AccountNav";
import { getPlayerProfile } from "@/lib/queries";
import { getUser } from "@/lib/user-auth";
import { CATEGORY_LABEL, displayName, flag, formatHcp } from "@/lib/text";
import { validUntilLabel } from "@/lib/countries";
import HandicapHistory from "@/components/HandicapHistory";
import { spread } from "@/lib/history";

export const dynamic = "force-dynamic";

const fmt = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const num = Number((await params).id);
  const p = Number.isInteger(num) ? await prisma.player.findUnique({ where: { id: num }, select: { fullName: true } }) : null;
  if (!p) return {};
  const name = displayName(p.fullName);
  return { title: `${name} – HandicAPP`, description: `Official polo handicaps of ${name}, by country.`, openGraph: { title: `${name} – HandicAPP`, description: `Official polo handicaps of ${name}, by country.` } };
}

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const num = Number(id);
  if (!Number.isInteger(num)) notFound();
  const profile = await getPlayerProfile(num);
  if (!profile) notFound();
  const { player, cards } = profile;
  const viewer = await getUser();
  const authed = !!viewer;
  const following = viewer ? !!(await prisma.playerFollow.findUnique({ where: { userId_playerId: { userId: viewer.id, playerId: player.id } }, select: { id: true } })) : false;
  const hv = (n: number | null, status?: string | null) => (authed ? formatHcp(n, status) : "🔒");

  // Unterschiede transparent machen: gleiche Kategorie, verschiedene Werte in verschiedenen Ländern.
  const byCat = new Map<string, Set<number>>();
  for (const c of cards) for (const v of c.values) byCat.set(v.category, v.value === null ? (byCat.get(v.category) ?? new Set()) : (byCat.get(v.category) ?? new Set()).add(v.value));
  const differs = authed && cards.length > 1 && [...byCat.values()].some((s) => s.size > 1);

  const range = authed ? spread(cards.map((c) => ({ label: c.committee.abbreviation || c.committee.country, values: c.values }))) : null;

  const details: CountryDetail[] = cards.map((c) => ({
    id: c.committee.id,
    title: `${flag(c.committee.countryCode)} ${c.committee.abbreviation || c.committee.country}`,
    committeeName: c.committee.name,
    website: c.committee.website ?? null,
    values: c.values.map((v) => ({ label: [CATEGORY_LABEL[v.category], v.temporary ? "temporary" : ""].filter(Boolean).join(" · "), value: hv(v.value, v.status) })),
    club: c.club,
    listDate: fmt(c.validFrom),
    year: String(c.validFrom.getUTCFullYear()),
    validUntilLabel: validUntilLabel(c.committee.countryCode),
    listDateLabel: c.mainIsUpcoming ? "Valid from" : "List as of",
    sourceFile: c.sourceFile,
    note: c.note,
    validUntil: c.validUntil ? fmt(c.validUntil) : null,
    enabled: c.enabled,
    statusText: c.statusText,
    upcoming: c.upcoming && {
      date: fmt(c.upcoming.validFrom),
      year: String(c.upcoming.validFrom.getUTCFullYear()),
      text: c.upcoming.values.map((v) => `${hv(v.value, v.status)}${CATEGORY_LABEL[v.category] ? " " + CATEGORY_LABEL[v.category] : ""}`).join(" · "),
      note: c.upcoming.note,
    },
    notInForce: c.mainIsUpcoming,
    isTestData: c.isTestData,
  }));

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-6">
      <div className="flex items-start justify-between gap-4">
        <Link href="/" className="text-2xl"><Wordmark /></Link>
        <a href="https://standing-rock.com" target="_blank" rel="noopener noreferrer" aria-label="Standing Rock">
          <Image src="/feathers.png" alt="Standing Rock" width={215} height={492} className="h-16 w-auto" priority />
        </a>
      </div>
      <div className="mt-3"><AccountNav next={`/player/${num}`} /></div>
      <div className="mt-3"><SearchBox /></div>

      <section className="mt-10 text-center">
        <h1 className="text-3xl font-semibold">{displayName(player.fullName)}</h1>
        {authed && <div className="mt-2 flex flex-wrap items-center justify-center gap-2"><FollowButton playerId={player.id} initial={following} /><ShareCard playerId={player.id} name={displayName(player.fullName)} /></div>}
        {player.nationality && <p className="mt-1 text-black">{player.nationality}</p>}
        {!authed && (
          <p className="mx-auto mt-4 max-w-md rounded-xl border border-brand bg-white px-4 py-3 text-sm text-black">
            🔒 <Link href={`/register?next=/player/${num}`} className="font-semibold underline">Sign up free</Link> or{" "}
            <Link href={`/login?next=/player/${num}`} className="font-semibold underline">log in</Link> to see the handicaps.
          </p>
        )}
        {authed && cards.some((c) => c.values.some((v) => v.status)) && (
          <p className="mx-auto mt-4 max-w-md text-xs text-black">
            Codes such as NR, NC or SNP are status entries shown exactly as in the association’s list. Their meaning is defined by the association.
          </p>
        )}
        {differs && (
          <p className="mx-auto mt-4 max-w-md rounded-xl border border-brand bg-white px-4 py-2 text-sm text-black">
            This player has different handicaps in different countries.
          </p>
        )}
        {range && (
          <p className="mx-auto mt-3 max-w-md text-sm text-black">
            {range.diff === 0
              ? `Same value in all ${range.count} countries.`
              : <>Highest <b>{formatHcp(range.hi.value, null)}</b> ({range.hi.label}) · Lowest <b>{formatHcp(range.lo.value, null)}</b> ({range.lo.label}) · Difference <b>{range.diff}</b></>}
            <span className="block text-xs text-black">Current list of each country; lists have different dates.</span>
          </p>
        )}
      </section>

      <section className="mt-8">
        <PlayerGlobe
          markers={cards
            .filter((c) => c.committee.countryCode)
            .map((c) => ({
              id: c.committee.id,
              code: c.committee.countryCode as string,
              flag: flag(c.committee.countryCode),
              label: c.committee.abbreviation || c.committee.country,
              value: authed ? c.values.map((v) => hv(v.value, v.status)).join(" / ") : "🔒",
            }))}
          details={details}
        />
      </section>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        {cards.map((c) => (
          <article key={c.committee.id} className="rounded-2xl border border-black bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold"><Link href={`/committee/${c.committee.id}`} className="hover:underline">{flag(c.committee.countryCode)} {c.committee.abbreviation || c.committee.country}</Link></h2>
                <p className="text-sm text-black">{c.committee.name}</p>
                <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${c.mainIsUpcoming ? "border border-brand bg-white text-black" : "bg-black text-white"}`}>{c.validFrom.getUTCFullYear()}{c.mainIsUpcoming ? " · announced" : ""}</span>
              </div>
              <div className="text-right">
                {c.values.map((v) => (
                  <p key={v.category} className="leading-tight">
                    <span className="text-4xl font-bold text-brand">{hv(v.value, v.status)}</span>
                    {(CATEGORY_LABEL[v.category] || v.temporary) && <span className="ml-2 text-sm text-black">{[CATEGORY_LABEL[v.category], v.temporary ? "temporary" : ""].filter(Boolean).join(" · ")}</span>}
                    {authed && (() => {
                      const ch = c.changes.find((x) => x.category === v.category);
                      if (!ch) return null;
                      const cls = ch.kind === "up" ? "border border-black bg-white text-black" : ch.kind === "down" ? "border border-black bg-white text-black" : "bg-white text-black";
                      const sign = ch.kind === "up" ? "▲ +" : ch.kind === "down" ? "▼ " : "Changed";
                      return <span className={`ml-2 inline-block rounded-full px-2 py-0.5 align-middle text-xs font-semibold ${cls}`} title={`Previous value ${ch.from} (${fmt(ch.fromDate)})`}>{ch.delta !== null ? `${sign}${ch.delta}` : sign} · was {ch.from}</span>;
                    })()}
                  </p>
                ))}
              </div>
            </div>
            <dl className="mt-4 space-y-1 text-sm">
              {c.club && <div><dt className="inline text-black">Club: </dt><dd className="inline font-medium">{authed ? <Link href={`/committee/${c.committee.id}?club=${encodeURIComponent(c.club)}`} className="hover:underline">{c.club}</Link> : c.club}</dd></div>}
              <div><dt className="inline text-black">{c.mainIsUpcoming ? "Valid from: " : "List as of: "}</dt><dd className="inline">{fmt(c.validFrom)}</dd></div>
              {c.note && <p className="text-black">{c.note}</p>}
              {c.validUntil && <div><dt className="inline text-black">{validUntilLabel(c.committee.countryCode)}: </dt><dd className="inline">{fmt(c.validUntil)}</dd></div>}
              {c.enabled !== null && (
                <p className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${c.enabled ? "border border-black bg-white text-black" : "bg-white text-black"}`}>
                  {c.enabled ? "Eligible to play" : "Not eligible (expired)"}
                </p>
              )}
              {c.statusText && <p className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${/expired/i.test(c.statusText) ? "border border-brand bg-white text-black" : "bg-white text-black"}`}>{c.statusText}</p>}
              {c.mainIsUpcoming && <p className="inline-block rounded-full border border-brand bg-white px-2.5 py-0.5 text-xs font-semibold text-black">Not yet in force</p>}
              {c.isTestData && <p className="inline-block rounded-full border border-black bg-white px-2.5 py-0.5 text-xs font-semibold text-black">Test data</p>}
            </dl>
            {authed && <HandicapHistory history={c.history} />}
            {c.upcoming && (
              <div className="mt-4 rounded-xl border border-brand bg-white p-3 text-sm text-black">
                <p className="font-semibold">
                  <span className="mr-1.5 rounded-full border border-brand bg-white px-2 py-0.5 text-xs font-bold">{c.upcoming.validFrom.getUTCFullYear()} · announced</span>
                  From {fmt(c.upcoming.validFrom)}:{" "}
                  {c.upcoming.values.map((v) => `${hv(v.value, v.status)}${CATEGORY_LABEL[v.category] ? " " + CATEGORY_LABEL[v.category] : ""}`).join(" · ")}
                </p>
                {c.upcoming.note && <p className="mt-0.5">{c.upcoming.note}</p>}
              </div>
            )}
          </article>
        ))}
      </section>
    </main>
  );
}
