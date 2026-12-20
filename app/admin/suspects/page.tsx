import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";
import { findSuspects, type Level } from "@/lib/diagnose";
import { prisma } from "@/lib/prisma";
import { CATEGORY_LABEL, displayName, formatHcp } from "@/lib/text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Suspects – HandicAPP", robots: { index: false, follow: false } };

const SHOW = 100;
const LABEL: Record<Level, string> = { strong: "Strong", medium: "Medium", weak: "Weak" };
const BADGE: Record<Level, string> = { strong: "bg-red-100 text-red-800", medium: "bg-amber-100 text-amber-900", weak: "bg-slate-100 text-slate-700" };

export default async function SuspectsPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  if (!(adminEnabled() && (await isAdmin()))) return <main className="mx-auto max-w-4xl px-4 pt-6"><Link href="/admin" className="text-brand underline">Sign in at /admin first</Link></main>;
  const lv = (await searchParams).level;
  const filter: Level | "all" = lv === "strong" || lv === "medium" || lv === "weak" ? lv : "all";

  const hs = await prisma.handicap.findMany({
    select: { id: true, playerId: true, listId: true, category: true, value: true, club: true, list: { select: { committeeId: true, validFrom: true, committee: { select: { abbreviation: true, country: true } } } } },
  });
  const rows = hs.map((h) => ({ handicapId: h.id, playerId: h.playerId, listId: h.listId, committeeId: h.list.committeeId, committee: h.list.committee.abbreviation || h.list.committee.country, validFrom: h.list.validFrom, category: h.category, value: h.value, club: h.club }));
  const all = findSuspects(rows);
  const count = { strong: all.filter((s) => s.level === "strong").length, medium: all.filter((s) => s.level === "medium").length, weak: all.filter((s) => s.level === "weak").length };
  const shown = all.filter((s) => filter === "all" || s.level === filter).slice(0, SHOW);
  const players = await prisma.player.findMany({ where: { id: { in: shown.map((s) => s.playerId) } }, select: { id: true, fullName: true } });
  const name = new Map(players.map((p) => [p.id, p.fullName]));
  const byPlayer = new Map<number, typeof rows>();
  for (const r of rows) if (shown.some((s) => s.playerId === r.playerId)) byPlayer.set(r.playerId, [...(byPlayer.get(r.playerId) ?? []), r]);

  const tab = (l: Level | "all", text: string) => (
    <Link href={l === "all" ? "/admin/suspects" : `/admin/suspects?level=${l}`} className={`rounded-full border px-3 py-1 text-sm ${filter === l ? "border-brand bg-brand text-white" : "border-slate-200 bg-white"}`}>{text}</Link>
  );
  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-8 text-2xl font-semibold">Possibly merged people</h1>
      <p className="mt-1 text-sm text-slate-600"><Link href="/admin" className="underline">← Import</Link> · Players whose handicaps look like they belong to two different people (for example father and son). These are hints, not proof. Nothing is changed here: open a player and split it on the next page if needed.</p>
      <p className="mt-3 flex flex-wrap gap-2">{tab("all", `All (${all.length})`)}{tab("strong", `Strong (${count.strong})`)}{tab("medium", `Medium (${count.medium})`)}{tab("weak", `Weak (${count.weak})`)}</p>
      <details className="mt-3 text-sm text-slate-600"><summary className="cursor-pointer">How are these found?</summary>
        <ul className="mt-2 list-disc pl-5"><li><b>Strong:</b> one list shows two different clubs for the same player.</li><li><b>Medium:</b> in the same country and category the club changes between two lists and the value jumps by 3 or more.</li><li><b>Weak:</b> the value jumps by 5 or more between two lists of one country, or two countries show values 6 or more apart at about the same time.</li></ul></details>
      <div className="mt-5 space-y-4">
        {shown.map((s) => (
          <section key={s.playerId} className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-base font-semibold"><span className={`mr-2 rounded-full px-2 py-0.5 text-xs font-semibold ${BADGE[s.level]}`}>{LABEL[s.level]}</span>{displayName(name.get(s.playerId) ?? "?")} <span className="font-normal text-slate-500">#{s.playerId}</span></p>
              <span className="flex gap-3"><Link href={`/player/${s.playerId}`} className="underline">Profile</Link><Link href={`/admin/split?id=${s.playerId}`} className="font-medium text-brand-dark underline">Split…</Link></span>
            </div>
            <ul className="mt-2 list-disc pl-5 text-slate-700">{s.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            <ul className="mt-2 space-y-0.5 text-xs text-slate-500">
              {(byPlayer.get(s.playerId) ?? []).sort((a, b) => b.validFrom.getTime() - a.validFrom.getTime()).map((h) => (
                <li key={h.handicapId}>{h.committee} · {formatHcp(h.value, null)}{CATEGORY_LABEL[h.category] ? ` ${CATEGORY_LABEL[h.category]}` : ""} · {h.club ?? "no club"} · {h.validFrom.toISOString().slice(0, 10)}</li>
              ))}
            </ul>
          </section>
        ))}
        {shown.length === 0 && <p className="rounded-xl bg-emerald-50 p-4 text-emerald-900">No suspects in this category.</p>}
        {all.filter((s) => filter === "all" || s.level === filter).length > SHOW && <p className="text-sm text-slate-500">Showing the first {SHOW}. Resolve some and reload.</p>}
      </div>
    </main>
  );
}
