import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import { DeletePlayerButton, SplitForm, UndoMergeButton } from "@/components/SplitForm";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { CATEGORY_LABEL, displayName, formatHcp, normalize } from "@/lib/text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Split player – HandicAPP", robots: { index: false, follow: false } };

export default async function SplitPage({ searchParams }: { searchParams: Promise<{ q?: string; id?: string }> }) {
  if (!(adminEnabled() && (await isAdmin()))) return <main className="mx-auto max-w-4xl px-4 pt-6"><Link href="/admin" className="text-brand underline">Sign in at /admin first</Link></main>;
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const id = Number(sp.id);
  const found = q.length >= 2
    ? await prisma.player.findMany({ where: { searchName: { contains: normalize(q) } }, take: 30, orderBy: { fullName: "asc" }, include: { _count: { select: { handicaps: true } } } })
    : [];
  const player = Number.isInteger(id)
    ? await prisma.player.findUnique({ where: { id }, include: { handicaps: { include: { list: { include: { committee: true } } }, orderBy: [{ list: { validFrom: "desc" } }, { category: "asc" }] } } })
    : null;
  const logs = await prisma.mergeLog.findMany({ where: { undoneAt: null }, orderBy: { id: "desc" }, take: 20 });

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-8 text-2xl font-semibold">Split a player</h1>
      <p className="mt-1 text-sm text-slate-600"><Link href="/admin" className="underline">← Import</Link> · Use this when two different people (for example father and son) were merged into one player. Move the handicaps of the second person to a new player.</p>

      <form className="mt-5 flex gap-2" action="/admin/split">
        <input name="q" defaultValue={q} placeholder="Search a player by name…" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-2" />
        <button className="rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white">Search</button>
      </form>
      {q.length >= 2 && (
        <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white text-sm">
          {found.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2">
              <span><b>{displayName(p.fullName)}</b> <span className="text-slate-500">#{p.id} · {p._count.handicaps} handicaps{p.birthYear ? ` · born ${p.birthYear}` : ""}</span></span>
              <Link href={`/admin/split?q=${encodeURIComponent(q)}&id=${p.id}`} className="text-brand-dark underline">Open</Link>
            </li>
          ))}
          {found.length === 0 && <li className="px-4 py-3 text-slate-500">No player found.</li>}
        </ul>
      )}

      {player && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-semibold">{displayName(player.fullName)} <span className="text-sm font-normal text-slate-500">#{player.id} · born {player.birthYear ?? "unknown"} · nationality {player.nationality ?? "unknown"}</span></h2>
          <SplitForm
            playerId={player.id} firstName={player.firstName} lastName={player.lastName}
            handicaps={player.handicaps.map((h) => ({ id: h.id, label: `${h.list.committee.abbreviation || h.list.committee.country} · ${formatHcp(h.value, h.status)}${CATEGORY_LABEL[h.category] ? ` ${CATEGORY_LABEL[h.category]}` : ""} · ${h.club ?? "no club"} · list ${h.list.validFrom.toISOString().slice(0, 10)}` }))}
          />
          <DeletePlayerButton playerId={player.id} name={displayName(player.fullName)} count={player.handicaps.length} />
        </section>
      )}

      <h2 className="mt-10 text-lg font-semibold">Recent merges</h2>
      <p className="text-sm text-slate-600">Merges made since this log exists can be undone here. Older merges cannot, use “Split a player” above.</p>
      <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white text-sm">
        {logs.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
            <span>{l.createdAt.toISOString().slice(0, 16).replace("T", " ")} · <b>{displayName((l.removed as { fullName: string }).fullName)}</b> merged into #{l.keptPlayerId} ({l.handicapIds.length} handicaps)</span>
            <UndoMergeButton logId={l.id} />
          </li>
        ))}
        {logs.length === 0 && <li className="px-4 py-3 text-slate-500">No merges logged yet.</li>}
      </ul>
    </main>
  );
}
