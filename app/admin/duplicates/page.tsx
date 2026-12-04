import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import DuplicateActions, { MergeAllButton, MergeNamesButton, MergeSafeButton, ScanButton } from "@/components/DuplicateActions";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { isConflict, isSafePair } from "@/lib/merge";
import { CATEGORY_LABEL, displayName, formatHandicap } from "@/lib/text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Duplicates – HandicAPP", robots: { index: false, follow: false } };

export default async function DuplicatesPage() {
  const ok = adminEnabled() && (await isAdmin());
  if (!ok) {
    return (
      <main className="mx-auto max-w-4xl px-4 pt-6">
        <Link href="/admin" className="text-brand underline">Sign in at /admin first</Link>
      </main>
    );
  }
  const include = { handicaps: { include: { list: { include: { committee: true } } }, orderBy: { list: { validFrom: "desc" as const } } } };
  const cands = await prisma.duplicateCandidate.findMany({
    where: { status: "PENDING" }, orderBy: { id: "asc" },
    include: { playerA: { include }, playerB: { include } },
  });

  const per = new Map<number, number>();
  for (const c of cands) for (const id of [c.playerAId, c.playerBId]) per.set(id, (per.get(id) ?? 0) + 1);
  const safe = cands.filter((c) => isSafePair(c.playerA, c.playerB) && per.get(c.playerAId) === 1 && per.get(c.playerBId) === 1).length;

  const conflicts = cands.filter((c) => isConflict(c.playerA, c.playerB)).length;
  const mergeable = cands.length - conflicts;

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-8 text-2xl font-semibold">Review duplicates</h1>
      <p className="mt-1 text-sm text-slate-600"><Link href="/admin" className="underline">← Import</Link> · Entries with similar names are never merged automatically. Decide for each pair.</p>
      <MergeNamesButton />
      <ScanButton />
      {safe > 0 && <MergeSafeButton count={safe} />}
      {mergeable > 0 && <MergeAllButton count={mergeable} conflicts={conflicts} />}
      {cands.length === 0 && <p className="mt-6 rounded-xl bg-emerald-50 p-4 text-emerald-900">Nothing to review.</p>}
      <div className="mt-6 space-y-6">
        {cands.map((c) => (
          <section key={c.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{c.reason}</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {[c.playerA, c.playerB].map((p) => (
                <div key={p.id}>
                  <p className="font-semibold"><Link href={`/player/${p.id}`} className="hover:underline">{displayName(p.fullName)}</Link></p>
                  <p className="text-sm text-slate-500">Born: {p.birthYear ?? "unknown"} · Nationality: {p.nationality ?? "unknown"}</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {p.handicaps.map((h) => (
                      <li key={h.id}>
                        <b>{h.list.committee.abbreviation || h.list.committee.country}</b> {formatHandicap(h.value)}{CATEGORY_LABEL[h.category] ? ` ${CATEGORY_LABEL[h.category]}` : ""}
                        <span className="text-slate-500"> · {h.club ?? "no club"} · list {h.list.validFrom.toISOString().slice(0, 10)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <DuplicateActions id={c.id} />
          </section>
        ))}
      </div>
    </main>
  );
}
