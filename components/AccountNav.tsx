import Link from "next/link";
import { getUser } from "@/lib/user-auth";
import LogoutButton from "@/components/LogoutButton";

/** Kleine Leiste oben: Log in / Register bzw. Konto und Log out. */
export default async function AccountNav({ next = "/" }: { next?: string }) {
  const user = await getUser();
  const q = `?next=${encodeURIComponent(next)}`;
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 whitespace-nowrap text-sm font-semibold">
      {user ? (
        <>
          <Link href="/members" className="text-black hover:text-brand">Members</Link>
          <Link href="/following" className="text-black hover:text-brand">Following</Link>
          <Link href="/me" className="text-black hover:text-brand">My profile</Link>
          <LogoutButton />
        </>
      ) : (
        <>
          <Link href={`/login${q}`} className="text-black hover:text-brand">Log in</Link>
          <Link href={`/register${q}`} className="rounded-full bg-brand px-4 py-1.5 text-white hover:bg-black">Sign up free</Link>
        </>
      )}
    </div>
  );
}
