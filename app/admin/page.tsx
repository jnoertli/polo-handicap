import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";
import { getDirectory } from "@/lib/fip";
import AdminPanel from "@/components/AdminPanel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin – HandicAPP", robots: { index: false, follow: false } };

export default async function AdminPage() {
  const enabled = adminEnabled();
  const fip = getDirectory().entries.filter((e) => e.countryCode).map((e) => ({
    label: `${e.countryName} – ${e.name}`, country: e.countryName, countryCode: e.countryCode as string,
    abbreviation: e.short === e.countryCode ? "" : e.short, name: e.name, website: e.website ?? "",
  }));
  const signedIn = enabled && (await isAdmin());

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-8 text-2xl font-semibold">Admin</h1>
      {!enabled ? (
        <p className="mt-4 rounded-xl border border-brand bg-white p-4 text-black">
          Admin is disabled. Set the environment variable <code>ADMIN_PASSWORD</code> (at least 12 characters) on the server.
        </p>
      ) : (
        <AdminPanel signedIn={signedIn} fip={fip} />
      )}
    </main>
  );
}
