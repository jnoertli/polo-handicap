import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import OverviewTable, { STAGE_COLOR } from "@/components/OverviewTable";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";
import { loadOverview, STAGE_LABEL, STAGE_ORDER } from "@/lib/overview";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lists overview – HandicAPP", robots: { index: false, follow: false } };

export default async function OverviewPage() {
  if (!(adminEnabled() && (await isAdmin()))) return <main className="mx-auto max-w-5xl px-4 pt-6"><Link href="/admin" className="text-brand underline">Sign in at /admin first</Link></main>;
  const o = await loadOverview();
  const pct = (n: number) => (o.total ? (n / o.total) * 100 : 0);
  const done = o.countriesTotal ? Math.round((o.countriesWithList / o.countriesTotal) * 100) : 0;
  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-8 text-2xl font-semibold">Lists overview</h1>
      <p className="mt-1 text-sm text-slate-600"><Link href="/admin" className="underline">← Import</Link> · One row per association: where its list comes from, where you stored it, who to contact and how far we are. Only links are kept here, never the list files.</p>

      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
        <p className="text-lg font-semibold">{o.countriesWithList} of {o.countriesTotal} countries have a list <span className="font-normal text-slate-500">({done} %)</span></p>
        <div className="mt-3 flex h-4 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label="Progress by status">
          {STAGE_ORDER.map((k) => o.counts[k] > 0 && <div key={k} className={STAGE_COLOR[k].bar} style={{ width: `${pct(o.counts[k])}%` }} title={`${STAGE_LABEL[k]}: ${o.counts[k]}`} />)}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {STAGE_ORDER.map((k) => <li key={k} className="flex items-center gap-1.5"><span className={`inline-block h-2.5 w-2.5 rounded-full ${STAGE_COLOR[k].bar}`} />{STAGE_LABEL[k]} <b>{o.counts[k]}</b></li>)}
        </ul>
        <p className="mt-3 text-sm text-slate-600"><b>{o.total}</b> associations · <b>{o.players.toLocaleString("en")}</b> players · <b>{o.handicaps.toLocaleString("en")}</b> handicaps · <b>{o.stale}</b> list(s) older than a year</p>
      </section>

      <OverviewTable rows={o.rows} />
    </main>
  );
}
