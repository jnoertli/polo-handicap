import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import ResetForm from "@/components/ResetForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reset password – HandicAPP", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = String((await searchParams).token ?? "");
  const valid = /^[0-9a-f]{64}$/.test(token);
  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 text-center">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-10 text-3xl font-semibold">Choose a new password</h1>
      {valid ? <ResetForm mode="reset" token={token} /> : (
        <p className="mx-auto mt-6 max-w-sm rounded-xl border border-brand bg-white p-4 text-black">This link is not valid. <Link href="/forgot-password" className="underline">Request a new one</Link>.</p>
      )}
    </main>
  );
}
