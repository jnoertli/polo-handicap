import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AccountNav from "@/components/AccountNav";
import ProfileForm from "@/components/ProfileForm";
import { Wordmark } from "@/components/Logo";
import { countryName, PROFILE_COUNTRY_CODES } from "@/lib/countries";
import { getProfile } from "@/lib/profile";
import { getUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My profile – HandicAPP", robots: { index: false, follow: false } };

export default async function Me() {
  const user = await getUser();
  if (!user) redirect("/login?next=/me");
  const p = await getProfile(user.id);
  const countries = PROFILE_COUNTRY_CODES.map((code) => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="text-2xl"><Wordmark /></Link>
        <AccountNav next="/me" />
      </div>
      <h1 className="mt-10 text-center text-3xl font-semibold">{p ? "My profile" : "Create your profile"}</h1>
      <p className="mx-auto mt-2 max-w-md text-center text-slate-600">Tell other members where you play and which team you ride for, so you can connect.</p>
      {p && <p className="mt-2 text-center text-sm"><Link href={`/u/${p.id}`} className="text-brand-dark underline">View my public profile</Link></p>}
      <ProfileForm
        profileId={p?.id ?? null}
        photoVersion={p?.photoVersion ?? null}
        countries={countries}
        initial={{ displayName: p?.displayName ?? "", kind: p?.kind ?? "PLAYER", otherRole: p?.otherRole ?? "", role: p?.role ?? null, countries: p?.countries ?? [], team: p?.team ?? "", bio: p?.bio ?? "", contact: p?.contact ?? "", phone: p?.phone ?? "", listed: p?.listed ?? true }}
      />
    </main>
  );
}
