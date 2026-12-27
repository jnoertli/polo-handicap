import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import AccountNav from "@/components/AccountNav";
import Footer from "@/components/Footer";
import Banner from "@/components/Banner";

export default function InfoPage({ title, next, children }: { title: string; next: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 pb-10 pt-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="text-2xl"><Wordmark /></Link>
        <AccountNav next={next} />
      </div>
      <Banner className="mt-8"><h1 className="text-3xl font-semibold text-white">{title}</h1></Banner>
      <div className="mt-6 space-y-4 leading-relaxed text-black [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-black [&_li]:ml-5 [&_li]:list-disc [&_a]:text-black [&_a]:underline">
        {children}
      </div>
      <Footer />
    </main>
  );
}
