import Link from "next/link";
import { getUser } from "@/lib/user-auth";
import LogoutButton from "@/components/LogoutButton";

/** Kleine Leiste oben: Log in / Register bzw. Konto und Log out. */
export default async function AccountNav({ next = "/" }: { next?: string }) {
  const user = await getUser();
  const q = `?next=${encodeURIComponent(next)}`;
  return (
    <div className="flex items-center justify-end gap-3 text-sm font-semibold">
      {user ? (
        <>
          <Link href="/members" className="text-slate-700 hover:text-brand-dark">Members</Link>
          <Link href="/following" className="text-slate-700 hover:text-brand-dark">Following</Link>
          <Link href="/me" className="text-slate-700 hover:text-brand-dark">My profile</Link>
          <LogoutButton />
        </>
      ) : (
        <>
          <Link href={`/login${q}`} className="text-slate-700 hover:text-brand-dark">Log in</Link>
          <Link href={`/register${q}`} className="rounded-full bg-brand px-4 py-1.5 text-white hover:bg-brand-dark">Sign up free</Link>
        </>
      )}
    </div>
  );
}
