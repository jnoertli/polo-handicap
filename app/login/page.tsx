import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { Wordmark } from "@/components/Logo";
import { getUser, safeNext, userAuthEnabled } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Log in – HandicAPP" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getUser()) redirect(next);
  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 text-center">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-10 text-3xl font-semibold">Log in</h1>
      
      {userAuthEnabled() ? <AuthForm mode="login" next={next} /> : <p className="mt-6 rounded-xl border border-brand bg-white p-4 text-black">Accounts are not available yet.</p>}
    </main>
  );
}
