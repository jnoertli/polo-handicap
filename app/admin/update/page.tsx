import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import { QuickUpdateForm, UndoQuickButton } from "@/components/QuickUpdateForm";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { pickLists } from "@/lib/queries";
import { MANUAL_PREFIX } from "@/lib/quick-update";
import { CATEGORY_LABEL, displayName, formatHcp, normalize } from "@/lib/text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Quick update – HandicAPP", robots: { index: false, follow: false } };

export default async function UpdatePage({ searchParams }: { searchParams: Promise<{ q?: string; id?: string }> }) {
  if (!(adminEnabled() && (await isAdmin()))) return <main className="mx-auto max-w-4xl px-4 pt-6"><Link href="/admin" className="text-brand underline">Sign in at /admin first</Link></main>;
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const id = Number(sp.id);
  const found = q.length >= 2
    ? await prisma.player.findMany({ where: { AND: normalize(q).split(" ").filter(Boolean).map((t) => ({ searchName: { contains: t } })) }, take: 30, orderBy: { fullName: "asc" }, include: { _count: { select: { handicaps: true } } } })
    : [];
  const player = Number.isInteger(id)
    ? await prisma.player.findUnique({ where: { id }, include: { handicaps: { include: { list: { include: { committee: true } } } } } })
    : null;
  const committees = player
    ? pickLists(player.handicaps).map(({ main }) => {
        const c = main[0].list.committee;
        return {
          id: c.id,
          label: `${c.country} · ${c.abbreviation || c.name}`,
          listDate: main[0].list.validFrom.toISOString().slice(0, 10),
          rows: main.map((h) => ({ category: h.category, label: CATEGORY_LABEL[h.category] ?? "", value: formatHcp(h.value, h.status) })),
        };
      })
    : [];

  const recent = await prisma.handicapList.findMany({
    where: { sourceFile: { startsWith: MANUAL_PREFIX } },
    orderBy: [{ importedAt: "desc" }], take: 15,
    include: { committee: true, handicaps: { include: { player: true }, orderBy: { playerId: "asc" } } },
  });

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-8 text-2xl font-semibold">Quick update</h1>
      <p className="mt-1 text-sm text-slate-600"><Link href="/admin" className="underline">← Import</Link> · Change one handicap of one player in one country, for example a mid-season change. It is saved as a small new list with its source and date. Nothing existing is overwritten.</p>

      <form className="mt-5 flex gap-2" action="/admin/update">
        <input name="q" defaultValue={q} placeholder="Search a player by name…" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-2" />
        <button className="rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white">Search</button>
      </form>
      {q.length >= 2 && (
        <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white text-sm">
          {found.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2">
              <span><b>{displayName(p.fullName)}</b> <span className="text-slate-500">#{p.id} · {p._count.handicaps} handicaps{p.birthYear ? ` · born ${p.birthYear}` : ""}</span></span>
              <Link href={`/admin/update?q=${encodeURIComponent(q)}&id=${p.id}`} className="text-brand-dark underline">Select</Link>
            </li>
          ))}
          {found.length === 0 && <li className="px-4 py-3 text-slate-500">No player found.</li>}
        </ul>
      )}

      {player && (
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-semibold">{displayName(player.fullName)} <span className="text-sm font-normal text-slate-500">#{player.id} · born {player.birthYear ?? "unknown"}</span></h2>
          <QuickUpdateForm playerId={player.id} playerName={displayName(player.fullName)} committees={committees} />
        </section>
      )}

      <h2 className="mt-10 text-lg font-semibold">Recent manual updates</h2>
      <p className="text-sm text-slate-600">“Undo” removes that player’s handicaps from the manual list; the earlier list stays as it was.</p>
      <ul className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white text-sm">
        {recent.flatMap((l) => {
          const byPlayer = new Map<number, typeof l.handicaps>();
          for (const h of l.handicaps) byPlayer.set(h.playerId, [...(byPlayer.get(h.playerId) ?? []), h]);
          return [...byPlayer.entries()].map(([pid, hs]) => (
            <li key={`${l.id}-${pid}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
              <span>
                <b>{displayName(hs[0].player.fullName)}</b> · {l.committee.abbreviation || l.committee.country} · {hs.map((h) => `${CATEGORY_LABEL[h.category] ? CATEGORY_LABEL[h.category] + " " : ""}${formatHcp(h.value, h.status)}${h.temporary ? " (temp.)" : ""}`).join(", ")}
                <span className="block text-xs text-slate-500">{l.sourceFile} · entered {l.importedAt.toISOString().slice(0, 16).replace("T", " ")}</span>
              </span>
              <UndoQuickButton listId={l.id} playerId={pid} label={displayName(hs[0].player.fullName)} />
            </li>
          ));
        })}
        {recent.length === 0 && <li className="px-4 py-3 text-slate-500">No manual updates yet.</li>}
      </ul>
    </main>
  );
}
