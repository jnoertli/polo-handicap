import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import CheckNowButton from "@/components/CheckNowButton";
import SourceRow, { KIND_LABEL } from "@/components/SourceRow";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { getDirectory } from "@/lib/fip";
import { flag } from "@/lib/text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sources – HandicAPP", robots: { index: false, follow: false } };

const DAY = 86_400_000;
const fmt = (d: Date) => d.toISOString().slice(0, 10);

export default async function SourcesPage() {
  if (!(adminEnabled() && (await isAdmin()))) {
    return <main className="mx-auto max-w-4xl px-4 pt-6"><Link href="/admin" className="text-brand underline">Sign in at /admin first</Link></main>;
  }
  const entries = getDirectory().entries;
  const [committees, sources, counts] = await Promise.all([
    prisma.committee.findMany({ include: { lists: { select: { validFrom: true, note: true }, orderBy: { validFrom: "desc" } } } }),
    prisma.source.findMany(),
    prisma.$queryRaw<{ committeeId: number; n: number }[]>`
      SELECT l."committeeId", COUNT(DISTINCT h."playerId")::int AS n
      FROM "Handicap" h JOIN "HandicapList" l ON l.id = h."listId" GROUP BY l."committeeId"`,
  ]);
  const byName = new Map(sources.map((s) => [s.fipName, s]));
  const nPlayers = new Map(counts.map((c) => [c.committeeId, c.n]));
  const now = new Date();

  const rows = entries.map((e) => {
    const cs = committees.filter((c) => c.countryCode && c.countryCode === e.countryCode && c.lists.length);
    const lists = cs.flatMap((c) => c.lists);
    const inForce = lists.filter((l) => l.validFrom <= now).map((l) => l.validFrom.getTime());
    const latest = inForce.length ? new Date(Math.max(...inForce)) : lists[0]?.validFrom ?? null;
    const players = cs.reduce((n, c) => n + (nPlayers.get(c.id) ?? 0), 0);
    const stale = latest ? now.getTime() - latest.getTime() > 365 * DAY : false;
    const state: "ok" | "stale" | "missing" = !lists.length ? "missing" : stale ? "stale" : "ok";
    return { e, src: byName.get(e.name), latest, players, state };
  });
  const ok = rows.filter((r) => r.state === "ok").length, stale = rows.filter((r) => r.state === "stale").length, missing = rows.length - ok - stale;
  const order = { missing: 0, stale: 1, ok: 2 } as const;
  rows.sort((a, b) => order[a.state] - order[b.state] || a.e.rank - b.e.rank || a.e.countryName.localeCompare(b.e.countryName));

  const badge = { ok: "bg-emerald-50 text-emerald-800", stale: "bg-amber-50 text-amber-900", missing: "bg-slate-100 text-slate-600" } as const;
  const label = { ok: "Up to date", stale: "Older than 1 year", missing: "No list yet" } as const;

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-8 text-2xl font-semibold">Sources and coverage</h1>
      <p className="mt-1 text-sm text-slate-600"><Link href="/admin" className="underline">← Import</Link> · One entry per FIP member. Shows what we already have and how each list can be obtained.</p>
      <p className="mt-4 text-sm"><b>{ok}</b> up to date · <b>{stale}</b> older than a year · <b>{missing}</b> without a list (of {rows.length} entries)</p>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
        <p className="font-semibold">Automatic check</p>
        <p className="mt-1 text-slate-600">Sources of type “Public web page” or “File at a fixed link” with a link are fetched once a week and compared with the last version. A change only sets a flag below; nothing is imported automatically. Sources with {rows.filter((r) => r.src?.changeDetectedAt).length} change(s) flagged.</p>
        <CheckNowButton />
      </div>

      <div className="mt-6 space-y-4">
        {rows.map(({ e, src, latest, players, state }) => (
          <section key={e.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{flag(e.countryCode)} {e.countryName} <span className="font-normal text-slate-500">· {e.short || e.name}</span></p>
                <p className="text-sm text-slate-500">{e.name} · {e.statusLabel}{e.person ? ` · ${e.role ?? "Contact"}: ${e.person}` : ""}{e.website ? " · " : ""}{e.website && <a href={e.website} className="underline" target="_blank" rel="noopener noreferrer">website</a>}</p>
              </div>
              <div className="text-right text-sm">
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge[state]}`}>{label[state]}</span>
                {latest && <p className="mt-1 text-slate-500">{players} players · list {fmt(latest)}</p>}
                {src?.lastCheckedAt && <p className="text-slate-500">checked {fmt(src.lastCheckedAt)}</p>}
                {src?.autoCheckedAt && <p className="text-slate-500">auto-check {fmt(src.autoCheckedAt)}: {src.autoStatus === "baseline" ? "first snapshot saved" : src.autoStatus}</p>}
                {src?.changeDetectedAt && <p className="font-semibold text-amber-800">Changed {fmt(src.changeDetectedAt)} – new list?</p>}
              </div>
            </div>
            <SourceRow fipName={e.name} kind={src?.kind ?? "UNKNOWN"} url={src?.url ?? ""} note={src?.note ?? ""} changed={!!src?.changeDetectedAt} />
          </section>
        ))}
      </div>
    </main>
  );
}
