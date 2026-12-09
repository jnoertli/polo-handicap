import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-auto pt-16 text-center text-sm text-slate-500">
      <p>Handicaps are shown exactly as published by each national committee.</p>
      <nav aria-label="Footer" className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 font-medium">
        <Link href="/about" className="hover:text-brand-dark">About</Link>
        <Link href="/sources" className="hover:text-brand-dark">Data sources</Link>
        <Link href="/privacy" className="hover:text-brand-dark">Privacy</Link>
        <a href="https://standing-rock.com" target="_blank" rel="noopener noreferrer" className="hover:text-brand-dark">Standing Rock</a>
      </nav>
    </footer>
  );
}
