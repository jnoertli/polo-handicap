import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import DuplicateActions, { ScanButton } from "@/components/DuplicateActions";
import SafeMerge from "@/components/SafeMerge";
import DuplicatePair, { type PairPlayer } from "@/components/DuplicatePair";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";
import { fatherSonHints } from "@/lib/fatherson";
import { prisma } from "@/lib/prisma";
import { CATEGORY_LABEL, displayName, formatHcp } from "@/lib/text";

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

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-8 text-2xl font-semibold">Review duplicates</h1>
      <p className="mt-1 text-sm text-black"><Link href="/admin" className="underline">← Import</Link> · Entries with similar names are never merged automatically, and there is no bulk merge: the same name is not enough (father and son often share a name). Decide each pair, using club, country and handicaps.</p>
      <ScanButton />
      <SafeMerge />
      {cands.length === 0 && <p className="mt-6 rounded-xl border border-black bg-white p-4 text-black">Nothing to review.</p>}
      <div className="mt-6 space-y-6">
        {cands.map((c) => {
          const hints = fatherSonHints(c.playerA, c.playerB);
          return (
          <section key={c.id} className={`rounded-2xl border bg-white p-4 ${hints.length ? "border-brand" : "border-black"}`}>
            {hints.length > 0 && <p className="mb-2 rounded-lg border border-brand bg-white px-3 py-2 text-sm text-black"><b>Possibly father and son:</b> {hints.join("; ")}. Probably two different people unless the data says otherwise.</p>}
            <p className="text-xs text-black">{c.reason}</p>
            <DuplicatePair candidateId={c.id} players={[c.playerA, c.playerB].map((p) => ({
              id: p.id, name: displayName(p.fullName), born: String(p.birthYear ?? "unknown"), nationality: p.nationality ?? "unknown",
              handicaps: p.handicaps.map((h) => ({
                id: h.id,
                label: `${h.list.committee.abbreviation || h.list.committee.country} ${formatHcp(h.value, h.status)}${CATEGORY_LABEL[h.category] ? ` ${CATEGORY_LABEL[h.category]}` : ""}`,
                detail: `${h.club ?? "no club"} · list ${h.list.validFrom.toISOString().slice(0, 10)}`,
              })),
            })) as [PairPlayer, PairPlayer]} />
            <DuplicateActions id={c.id} />
          </section>
          );
        })}
      </div>
    </main>
  );
}
