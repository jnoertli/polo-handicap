import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Wordmark } from "@/components/Logo";
import AccountNav from "@/components/AccountNav";
import Footer from "@/components/Footer";
import { browseCommittee, clubKey, getCommitteeOverview, PAGE_SIZE } from "@/lib/browse";
import { CATEGORY_LABEL, displayName, flag, formatHcp } from "@/lib/text";
import { getUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Committee – HandicAPP" };

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const num = (v: string) => { const n = Number(v.replace(",", ".")); return v.trim() !== "" && Number.isFinite(n) ? n : null; };

export default async function CommitteePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const { id } = await params;
  const sp = await searchParams;
  const cid = Number(id);
  if (!Number.isInteger(cid)) notFound();
  const ov = await getCommitteeOverview(cid);
  if (!ov) notFound();
  const { committee: c } = ov;
  const authed = !!(await getUser());
  const here = `/committee/${cid}`;

  const q = one(sp.q), club = one(sp.club), cat = one(sp.cat), min = one(sp.min), max = one(sp.max);
  const sort = (["name", "high", "low"] as const).find((s) => s === one(sp.sort)) ?? "name";
  const page = Math.max(1, parseInt(one(sp.page)) || 1);
  const result = authed ? await browseCommittee(cid, ov.clubs, { q, club, cat, min: num(min), max: num(max), sort, page }) : null;
  const filtered = !!(q || club || cat || min || max);
  const qs = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, club, cat, min, max, sort, ...over })) if (v && !(k === "sort" && v === "name") && !(k === "page" && v === "1")) p.set(k, v);
    const s = p.toString();
    return s ? `${here}?${s}` : here;
  };
  const selClub = ov.clubs.find((x) => x.key === clubKey(club));

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 pb-10 pt-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="text-2xl"><Wordmark /></Link>
        <AccountNav next={here} />
      </div>
      <p className="mt-8 text-sm"><Link href="/committees" className="text-brand-dark underline">← All countries</Link></p>
      <h1 className="mt-2 text-3xl font-semibold">{flag(c.countryCode)} {c.abbreviation || c.country}</h1>
      <p className="text-slate-500">{c.name}</p>
      <p className="mt-3 text-sm text-slate-700">
        {ov.playerCount.toLocaleString("en")} {ov.playerCount === 1 ? "player" : "players"}{ov.listDate && <> · list from {fmt(ov.listDate)}</>}
        {c.website && <> · <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-dark underline">website</a></>}
      </p>

      <h2 className="mt-8 text-xl font-semibold">Clubs</h2>
      {ov.clubs.length === 0 ? <p className="mt-2 text-sm text-slate-500">This list names no clubs.</p> : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {ov.clubs.map((x) => (
            <li key={x.key}>
              <Link href={authed ? `${here}?club=${encodeURIComponent(x.label)}` : `/login?next=${encodeURIComponent(here)}`}
                className={`inline-block rounded-full border px-3 py-1 text-sm ${selClub?.key === x.key ? "border-brand bg-brand text-white" : "border-slate-200 bg-white text-slate-800 hover:border-brand"}`}>
                {x.label} <span className={selClub?.key === x.key ? "text-white/80" : "text-slate-400"}>{x.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {ov.withoutClub > 0 && ov.clubs.length > 0 && <p className="mt-2 text-xs text-slate-400">{ov.withoutClub.toLocaleString("en")} {ov.withoutClub === 1 ? "player" : "players"} without a club in this list.</p>}

      <h2 className="mt-10 text-xl font-semibold">Players</h2>
      {!result ? (
        <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          🔒 <Link href={`/register?next=${encodeURIComponent(here)}`} className="font-semibold underline">Sign up free</Link> or{" "}
          <Link href={`/login?next=${encodeURIComponent(here)}`} className="font-semibold underline">log in</Link> to browse the players of this committee with their handicaps.
        </p>
      ) : (
        <>
          <form method="get" className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-3 text-sm sm:grid-cols-6">
            <input name="q" defaultValue={q} placeholder="Name" className="col-span-2 rounded-lg border border-slate-300 px-3 py-2 sm:col-span-2" />
            <select name="club" defaultValue={selClub?.label ?? ""} className="col-span-2 rounded-lg border border-slate-300 px-2 py-2 sm:col-span-2">
              <option value="">All clubs</option>
              {ov.clubs.map((x) => <option key={x.key} value={x.label}>{x.label} ({x.count})</option>)}
            </select>
            <select name="cat" defaultValue={cat} className="col-span-2 rounded-lg border border-slate-300 px-2 py-2 sm:col-span-2">
              <option value="">All categories</option>
              {ov.categories.map((k) => <option key={k} value={k}>{CATEGORY_LABEL[k] || "Handicap"}</option>)}
            </select>
            <input name="min" defaultValue={min} inputMode="decimal" placeholder="Handicap from" className="rounded-lg border border-slate-300 px-3 py-2" />
            <input name="max" defaultValue={max} inputMode="decimal" placeholder="to" className="rounded-lg border border-slate-300 px-3 py-2" />
            <select name="sort" defaultValue={sort} className="col-span-2 rounded-lg border border-slate-300 px-2 py-2">
              <option value="name">Sort by name</option>
              <option value="high">Highest handicap first</option>
              <option value="low">Lowest handicap first</option>
            </select>
            <button className="col-span-2 rounded-lg bg-brand px-3 py-2 font-semibold text-white">Apply</button>
          </form>
          <p className="mt-3 text-sm text-slate-600">
            {result.total.toLocaleString("en")} {result.total === 1 ? "player" : "players"}{filtered && <> · <Link href={here} className="text-brand-dark underline">clear filters</Link></>}
          </p>
          <ul className="mt-2 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {result.rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                <div className="min-w-0">
                  <Link href={`/player/${r.id}`} className="font-medium text-slate-900 hover:underline">{displayName(r.name)}</Link>
                  <p className="truncate text-xs text-slate-500">
                    {r.club ?? "no club"}{ov.listDate && r.listDate < ov.listDate && <> · list as of {fmt(r.listDate)}</>}
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-x-3 text-right">
                  {r.handicaps.map((h) => (
                    <span key={h.category} className="whitespace-nowrap">
                      <span className="text-lg font-bold text-brand">{formatHcp(h.value, h.status)}</span>
                      {(CATEGORY_LABEL[h.category] || h.temporary) && <span className="ml-1 text-xs text-slate-500">{[CATEGORY_LABEL[h.category], h.temporary ? "temporary" : ""].filter(Boolean).join(" · ")}</span>}
                    </span>
                  ))}
                </div>
              </li>
            ))}
            {result.rows.length === 0 && <li className="px-4 py-6 text-center text-sm text-slate-500">No players match.</li>}
          </ul>
          {result.pages > 1 && (
            <nav className="mt-4 flex items-center justify-between text-sm">
              {result.page > 1 ? <Link href={qs({ page: String(result.page - 1) })} className="rounded-full border border-slate-300 bg-white px-4 py-1.5">← Previous</Link> : <span />}
              <span className="text-slate-500">Page {result.page} of {result.pages} · {PAGE_SIZE} per page</span>
              {result.page < result.pages ? <Link href={qs({ page: String(result.page + 1) })} className="rounded-full border border-slate-300 bg-white px-4 py-1.5">Next →</Link> : <span />}
            </nav>
          )}
        </>
      )}
      <Footer />
    </main>
  );
}
