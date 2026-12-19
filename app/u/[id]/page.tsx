import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AccountNav from "@/components/AccountNav";
import { Wordmark } from "@/components/Logo";
import { countryName } from "@/lib/countries";
import { prisma } from "@/lib/prisma";
import { ROLE_LABEL } from "@/lib/profile";
import { flag } from "@/lib/text";
import { getUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Member – HandicAPP", robots: { index: false, follow: false } };

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const num = Number(id);
  if (!Number.isInteger(num)) notFound();
  const user = await getUser();
  if (!user) redirect(`/login?next=/u/${num}`);
  const p = await prisma.profile.findUnique({ where: { id: num } });
  const own = p?.userId === user.id;
  if (!p || (!p.listed && !own)) notFound();

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="text-2xl"><Wordmark /></Link>
        <AccountNav next={`/u/${num}`} />
      </div>
      <article className="mx-auto mt-10 max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {p.photoVersion !== null && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/profile/photo/${p.id}?v=${p.photoVersion}`} alt={`Photo of ${p.displayName}`} width={120} height={120} className="mb-4 h-28 w-28 rounded-full border border-slate-200 object-cover" />
        )}
        <h1 className="text-3xl font-semibold">{p.displayName}</h1>
        <p className="mt-2 flex flex-wrap gap-2 text-sm font-semibold">
          <span className="rounded-full bg-slate-900 px-3 py-1 text-white">{p.kind === "PLAYER" ? "Player" : p.otherRole}</span>
          {p.kind === "PLAYER" && p.role && <span className="rounded-full bg-brand/10 px-3 py-1 text-brand-dark">{ROLE_LABEL[p.role]}</span>}
        </p>
        <dl className="mt-5 space-y-4 text-sm">
          {p.team && <div><dt className="text-slate-500">Team</dt><dd className="text-base font-medium">{p.team}</dd></div>}
          {p.countries.length > 0 && (
            <div><dt className="text-slate-500">{p.kind === "PLAYER" ? "Plays polo in" : "Active in polo in"}</dt>
              <dd className="mt-1 flex flex-wrap gap-2">{p.countries.map((c) => <span key={c} className="rounded-full border border-slate-200 px-3 py-1">{flag(c)} {countryName(c)}</span>)}</dd></div>
          )}
          {p.bio && <div><dt className="text-slate-500">About</dt><dd className="whitespace-pre-line text-base">{p.bio}</dd></div>}
          {p.phone && (
            <div><dt className="text-slate-500">Phone</dt>
              <dd className="text-base">
                <a href={`tel:${p.phone.replace(/\s/g, "")}`} className="font-medium">{p.phone}</a>
                <a href={`https://wa.me/${p.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer nofollow"
                  className="ml-3 inline-block rounded-full bg-emerald-600 px-3 py-1 text-sm font-semibold text-white hover:bg-emerald-700">WhatsApp</a>
              </dd></div>
          )}
          {p.contact && <div><dt className="text-slate-500">Contact</dt><dd className="break-words text-base">{p.contact}</dd></div>}
        </dl>
        {own && (
          <p className="mt-6 text-sm">
            <Link href="/me" className="text-brand-dark underline">Edit my profile</Link>
            {!p.listed && <span className="ml-2 text-slate-500">· not shown in the directory</span>}
          </p>
        )}
      </article>
    </main>
  );
}
