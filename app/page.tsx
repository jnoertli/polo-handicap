import SearchBox from "@/components/SearchBox";
import Link from "next/link";
import Directory from "@/components/Directory";
import { getStats } from "@/lib/queries";
import { getDirectory } from "@/lib/fip";
import { flag } from "@/lib/text";
import StandingRockLogo from "@/components/StandingRockLogo";
import { Wordmark } from "@/components/Logo";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const associations = tab === "associations";
  const stats = await getStats().catch(() => null);
  const directory = associations ? getDirectory() : null;
  const withHandicaps = (stats?.committees ?? []).map((c) => c.countryCode).filter((c): c is string => !!c);

  return (
    <main className={`mx-auto flex min-h-screen ${associations ? "max-w-4xl" : "max-w-3xl"} flex-col items-center px-4 pb-10 pt-6 text-center sm:pt-8`}>
      <div className="w-full"><AccountNav /></div>
      <h1 className="mt-8 text-5xl sm:mt-12 sm:text-6xl">
        <Wordmark />
      </h1>
      <p className="mt-2 text-lg font-semibold lowercase tracking-wide text-slate-500">by</p>
      <StandingRockLogo className="mt-2 text-3xl sm:text-4xl" />
      <p className="mt-6 text-lg text-slate-600 sm:text-xl">Every official handicap of a polo player, worldwide.</p>

      <nav className="mt-8 inline-flex rounded-full border border-slate-200 bg-white p-1 text-sm font-semibold" aria-label="Sections">
        <Link href="/" scroll={false} aria-current={!associations ? "page" : undefined}
          className={`rounded-full px-5 py-2 ${!associations ? "bg-brand text-white" : "text-slate-600 hover:text-slate-900"}`}>Search players</Link>
        <Link href="/?tab=associations" scroll={false} aria-current={associations ? "page" : undefined}
          className={`rounded-full px-5 py-2 ${associations ? "bg-brand text-white" : "text-slate-600 hover:text-slate-900"}`}>Associations</Link>
      </nav>

      {associations && directory ? (
        <div className="mt-8 w-full">
          <Directory entries={directory.entries} source={directory.source} retrievedAt={directory.retrievedAt}
            statedCount={directory.statedCount} withHandicaps={withHandicaps} />
        </div>
      ) : (
        <>
          <div className="mt-8 w-full">
            <SearchBox />
          </div>

          {stats && stats.players > 0 && (
            <div className="mt-10 flex flex-col items-center gap-3 text-slate-600">
              <p>
                {stats.players.toLocaleString("en")} {stats.players === 1 ? "player" : "players"} · lists from
              </p>
              <ul className="flex flex-wrap justify-center gap-2">
                {stats.committees.map((c) => (
                  <li key={c.id}>
                    <Link href={`/committee/${c.id}`} title={c.name} className="block rounded-full border border-slate-200 bg-white px-4 py-1.5 font-medium text-slate-900 hover:border-brand">
                      {flag(c.countryCode)} {c.abbreviation || c.name}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/committees" className="text-sm text-brand-dark underline">Browse by country, club and handicap</Link>
            </div>
          )}
        </>
      )}

      <Footer />
    </main>
  );
}
