import type { Metadata } from "next";
import Link from "next/link";
import DeleteListButton from "@/components/DeleteListButton";
import { Wordmark } from "@/components/Logo";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lists – HandicAPP", robots: { index: false, follow: false } };

export default async function ListsPage() {
  if (!(adminEnabled() && (await isAdmin()))) return <main className="mx-auto max-w-4xl px-4 pt-6"><Link href="/admin" className="text-brand underline">Sign in at /admin first</Link></main>;
  const committees = await prisma.committee.findMany({
    where: { lists: { some: {} } }, orderBy: [{ country: "asc" }, { name: "asc" }],
    include: { lists: { orderBy: { validFrom: "desc" }, include: { _count: { select: { handicaps: true } } } } },
  });
  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-8 text-2xl font-semibold">Imported lists</h1>
      <p className="mt-1 text-sm text-slate-600"><Link href="/admin" className="underline">← Import</Link> · Delete a wrong list (or all lists of a committee) before importing it again. The committee and its saved column mapping stay.</p>
      <div className="mt-6 space-y-5">
        {committees.map((c) => (
          <section key={c.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold">{c.country} <span className="font-normal text-slate-500">· {c.name}{c.abbreviation ? ` (${c.abbreviation})` : ""}</span></h2>
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {c.lists.map((l) => (
                <li key={l.id} className="py-3">
                  <p><b>{l.validFrom.toISOString().slice(0, 10)}</b> · {l.sourceFile} · {l._count.handicaps} handicaps{l.isTestData ? " · test data" : ""}</p>
                  <DeleteListButton action="list" id={l.id} label="Delete this list" what={`the list “${l.sourceFile}” (${l.validFrom.toISOString().slice(0, 10)}) with its ${l._count.handicaps} handicaps`} />
                </li>
              ))}
            </ul>
            {c.lists.length > 1 && <div className="mt-2"><DeleteListButton action="committee" id={c.id} label={`Delete ALL ${c.lists.length} lists of ${c.country}`} what={`all ${c.lists.length} lists of ${c.country} (${c.name})`} /></div>}
          </section>
        ))}
        {committees.length === 0 && <p className="rounded-xl bg-slate-100 p-4 text-slate-600">No lists imported yet.</p>}
      </div>
    </main>
  );
}
