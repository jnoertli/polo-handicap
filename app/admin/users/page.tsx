import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import SetPasswordForm from "@/components/SetPasswordForm";
import { adminEnabled, isAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Accounts – HandicAPP", robots: { index: false, follow: false } };

export default async function UsersPage() {
  const ok = adminEnabled() && (await isAdmin());
  if (!ok) return <main className="mx-auto max-w-4xl px-4 pt-6"><Link href="/admin" className="text-brand underline">Sign in at /admin first</Link></main>;
  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-8 text-2xl font-semibold">Reset a password</h1>
      <p className="mt-1 text-sm text-slate-600"><Link href="/admin" className="underline">← Import</Link> · Sets a new password for a user account, for example when the reset email is not available. Tell the user to change it afterwards.</p>
      <SetPasswordForm />
    </main>
  );
}
