import type { Metadata } from "next";
import Link from "next/link";
import PendingActions from "@/components/PendingActions";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { diffPending } from "@/lib/pending";
import type { Row } from "@/lib/import/engine";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pending updates – HandicAPP", robots: { index: false, follow: false } };

const d = (x: Date) => x.toISOString().slice(0, 10);

export default async function PendingPage() {
  if (!(adminEnabled() && (await isAdmin()))) {
    return <main className="mx-auto max-w-4xl px-4 pt-6"><Link href="/admin" className="text-brand underline">Sign in at /admin first</Link></main>;
  }
  const [open, done] = await Promise.all([
    prisma.pendingUpdate.findMany({ where: { status: "PENDING" }, include: { committee: true }, orderBy: { createdAt: "desc" } }),
    prisma.pendingUpdate.findMany({ where: { status: { not: "PENDING" } }, include: { committee: true }, orderBy: { decidedAt: "desc" }, take: 20 }),
  ]);
  const diffs = await Promise.all(open.map((p) => diffPending(p.committeeId, p.rows as unknown as Row[])));
  const more = (n: number, shown: number) => (n > shown ? <li className="text-slate-500">… and {n - shown} more</li> : null);
  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <div className="flex gap-4 text-sm"><Link href="/admin" className="text-slate-600 underline">Import</Link><Link href="/admin/duplicates" className="text-slate-600 underline">Review duplicates</Link><Link href="/admin/sources" className="text-slate-600 underline">Sources</Link><span className="font-medium">Pending updates</span></div>
      <h1 className="mt-4 text-2xl font-bold">Pending updates</h1>
      <p className="mt-1 text-sm text-slate-600">Lists submitted automatically wait here. Nothing reaches the database until you approve it, and an approval always creates a new list (existing lists are never overwritten).</p>
      {!open.length && <p className="mt-6 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">No pending lists.</p>}
      {open.map((p, i) => {
        const df = diffs[i];
        return (
          <section key={p.id} className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">{p.committee.country} · {p.committee.abbreviation || p.committee.name}</h2>
            <p className="text-sm text-slate-600">Valid from {d(p.validFrom)} · file “{p.sourceFile}” · submitted {d(p.createdAt)} by {p.origin}{p.skippedCount ? ` · ${p.skippedCount} rows skipped` : ""}</p>
            {p.sourceUrl && <p className="text-sm"><a href={p.sourceUrl} className="text-brand underline" target="_blank" rel="noreferrer">{p.sourceUrl}</a></p>}
            <p className="mt-2 text-sm">
              {df.total} players. {df.currentValidFrom ? `Compared with the current list (${df.currentValidFrom}), matched by name and birth year (approximate):` : "No list for this committee yet."}{" "}
              <b>{df.added.length}</b> new, <b>{df.removed.length}</b> missing, <b>{df.changed.length}</b> changed, {df.unchanged} unchanged.
            </p>
            {df.changed.length > 0 && <details className="mt-2 text-sm"><summary className="cursor-pointer">Changed handicaps</summary><ul className="mt-1 list-disc pl-5">{df.changed.slice(0, 200).map((c, j) => <li key={j}>{c.name}: {c.from} → <b>{c.to}</b></li>)}{more(df.changed.length, 200)}</ul></details>}
            {df.added.length > 0 && <details className="mt-1 text-sm"><summary className="cursor-pointer">New players</summary><ul className="mt-1 list-disc pl-5">{df.added.slice(0, 200).map((c, j) => <li key={j}>{c.name}: {c.values}</li>)}{more(df.added.length, 200)}</ul></details>}
            {df.removed.length > 0 && <details className="mt-1 text-sm"><summary className="cursor-pointer">Not in the new list</summary><ul className="mt-1 list-disc pl-5">{df.removed.slice(0, 200).map((c, j) => <li key={j}>{c.name}: {c.values}</li>)}{more(df.removed.length, 200)}</ul></details>}
            <PendingActions id={p.id} />
          </section>
        );
      })}
      {done.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold">Recently decided</h2>
          <ul className="mt-2 space-y-1 text-sm text-slate-600">
            {done.map((p) => <li key={p.id}>{p.status === "APPROVED" ? "✓" : "✗"} {p.committee.country} {d(p.validFrom)} “{p.sourceFile}” – {p.result}</li>)}
          </ul>
        </section>
      )}
    </main>
  );
}
