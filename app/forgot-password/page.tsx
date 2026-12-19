import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import ResetForm from "@/components/ResetForm";

export const metadata: Metadata = { title: "Forgot password – HandicAPP", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 text-center">
      <Link href="/" className="text-2xl"><Wordmark /></Link>
      <h1 className="mt-10 text-3xl font-semibold">Forgot your password?</h1>
      <p className="mx-auto mt-2 max-w-sm text-slate-600">Enter your email address. We will send you a link to choose a new password.</p>
      <ResetForm mode="forgot" />
    </main>
  );
}
