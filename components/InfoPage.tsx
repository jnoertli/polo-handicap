import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import AccountNav from "@/components/AccountNav";
import Footer from "@/components/Footer";

export default function InfoPage({ title, next, children }: { title: string; next: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 pb-10 pt-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="text-2xl"><Wordmark /></Link>
        <AccountNav next={next} />
      </div>
      <h1 className="mt-10 text-3xl font-semibold">{title}</h1>
      <div className="mt-6 space-y-4 leading-relaxed text-slate-700 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-slate-900 [&_li]:ml-5 [&_li]:list-disc [&_a]:text-brand-dark [&_a]:underline">
        {children}
      </div>
      <Footer />
    </main>
  );
}
