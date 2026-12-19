import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AccountNav from "@/components/AccountNav";
import { Wordmark } from "@/components/Logo";
import { countryName } from "@/lib/countries";
import { prisma } from "@/lib/prisma";
import { OTHER_ROLES } from "@/lib/profile-roles";
import { ROLE_LABEL } from "@/lib/profile";
import { flag } from "@/lib/text";
import { getUser } from "@/lib/user-auth";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Members – HandicAPP", robots: { index: false, follow: false } };

const PAGE = 60;
type SP = { q?: string; country?: string; type?: string; other?: string };

export default async function Members({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await getUser();
  if (!user) redirect("/login?next=/members");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const country = /^[A-Za-z]{2,3}$/.test(sp.country ?? "") ? (sp.country as string).toUpperCase() : "";
  const type = ["PLAYER", "PROFESSIONAL", "PATRON", "OTHER"].includes(sp.type ?? "") ? (sp.type as string) : "";
  const other = (OTHER_ROLES as readonly string[]).includes(sp.other ?? "") ? (sp.other as string) : "";

  const where: Prisma.ProfileWhereInput = { listed: true };
  if (q) where.OR = [{ displayName: { contains: q, mode: "insensitive" } }, { team: { contains: q, mode: "insensitive" } }];
  if (country) where.countries = { has: country };
  if (type === "PLAYER") where.kind = "PLAYER";
  else if (type === "PROFESSIONAL" || type === "PATRON") { where.kind = "PLAYER"; where.role = type; }
  else if (type === "OTHER") { where.kind = "OTHER"; if (other) where.otherRole = other; }

  const [total, members, all] = await Promise.all([
    prisma.profile.count({ where }),
    prisma.profile.findMany({ where, orderBy: { displayName: "asc" }, take: PAGE }),
    prisma.profile.findMany({ where: { listed: true }, select: { countries: true } }),
  ]);
  const countries = [...new Set(all.flatMap((p) => p.countries))].map((c) => ({ code: c, name: countryName(c) })).sort((a, b) => a.name.localeCompare(b.name));
  const filtered = !!(q || country || type);
  const field = "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="text-2xl"><Wordmark /></Link>
        <AccountNav next="/members" />
      </div>
      <h1 className="mt-10 text-center text-3xl font-semibold">Members</h1>
      <p className="mx-auto mt-2 max-w-md text-center text-slate-600">Find players and people from the polo world, and connect.</p>

      <form method="get" className="mt-6 grid gap-3 sm:grid-cols-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search name or team…" aria-label="Search members" className={`${field} sm:col-span-2`} />
        <select name="country" defaultValue={country} aria-label="Country" className={field}>
          <option value="">All countries</option>
          {countries.map((c) => <option key={c.code} value={c.code}>{flag(c.code)} {c.name}</option>)}
        </select>
        <select name="type" defaultValue={type} aria-label="Type" className={field}>
          <option value="">Everyone</option>
          <option value="PLAYER">Players (all)</option>
          <option value="PROFESSIONAL">Players – Professional</option>
          <option value="PATRON">Players – Patron / Amateur</option>
          <option value="OTHER">Other (all roles)</option>
        </select>
        <select name="other" defaultValue={other} aria-label="Role (for Other)" className={`${field} sm:col-span-2`}>
          <option value="">Any role (applies to “Other”)</option>
          {OTHER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <div className="flex gap-3 sm:col-span-2">
          <button className="rounded-full bg-brand px-6 py-2.5 font-semibold text-white hover:bg-brand-dark">Search</button>
          {filtered && <Link href="/members" className="self-center text-sm text-slate-600 underline">Reset</Link>}
        </div>
      </form>

      <p className="mt-6 text-sm text-slate-500">
        {total} {total === 1 ? "member" : "members"}{filtered ? " found" : ""}{total > PAGE ? ` – showing the first ${PAGE}, refine your search to see others` : ""}
      </p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {members.map((p) => (
          <li key={p.id}>
            <Link href={`/u/${p.id}`} className="block h-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-brand">
              {p.photoVersion !== null && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/profile/photo/${p.id}?v=${p.photoVersion}`} alt="" width={48} height={48} loading="lazy" className="float-right ml-3 h-12 w-12 rounded-full border border-slate-200 object-cover" />
              )}
              <p className="text-lg font-bold leading-snug">{p.displayName}{p.userId === user.id && <span className="ml-2 text-xs font-semibold text-slate-500">(you)</span>}</p>
              <p className="mt-1 flex flex-wrap gap-1.5 text-xs font-semibold">
                <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-white">{p.kind === "PLAYER" ? "Player" : p.otherRole}</span>
                {p.kind === "PLAYER" && p.role && <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-brand-dark">{ROLE_LABEL[p.role]}</span>}
              </p>
              {p.team && <p className="mt-2 text-sm text-slate-700">{p.team}</p>}
              {p.countries.length > 0 && <p className="mt-1 text-sm text-slate-500">{p.countries.slice(0, 6).map((c) => flag(c)).join(" ")}{p.countries.length > 6 ? ` +${p.countries.length - 6}` : ""}</p>}
            </Link>
          </li>
        ))}
      </ul>
      {total === 0 && (
        <p className="mt-6 rounded-xl bg-slate-100 p-4 text-center text-slate-600">
          {filtered ? "No members match your search." : "No members yet."} <Link href="/me" className="text-brand-dark underline">Create or edit your profile</Link> to appear here.
        </p>
      )}
    </main>
  );
}
