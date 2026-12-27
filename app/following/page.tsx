import type { Metadata } from "next";
import Link from "next/link";
import InfoPage from "@/components/InfoPage";
import NotifyToggle from "@/components/NotifyToggle";
import FollowButton from "@/components/FollowButton";
import { currentEntries } from "@/lib/follow";
import { mailEnabled } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { CATEGORY_LABEL, displayName } from "@/lib/text";
import { getUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Following – HandicAPP" };

const fmt = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export default async function Following() {
  const user = await getUser();
  if (!user) return (
    <InfoPage title="Following" next="/following">
      <p><Link href="/login?next=/following">Log in</Link> or <Link href="/register?next=/following">sign up free</Link> to follow players and see their handicaps in one place.</p>
    </InfoPage>
  );
  const [u, follows] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { notifyChanges: true } }),
    prisma.playerFollow.findMany({ where: { userId: user.id }, include: { player: { select: { id: true, fullName: true } } }, orderBy: { player: { searchName: "asc" } } }),
  ]);
  const { entries } = await currentEntries(follows.map((f) => f.playerId));
  return (
    <InfoPage title="Following" next="/following">
      {follows.length === 0 ? (
        <p>You do not follow anyone yet. Open a player and press “Follow”.</p>
      ) : (
        <>
          <NotifyToggle initial={u.notifyChanges} mailReady={mailEnabled()} />
          <ul className="!ml-0 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {follows.map((f) => {
              const cur = [...(entries.get(f.playerId)?.values() ?? [])];
              return (
                <li key={f.id} className="!ml-0 !list-none flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <Link href={`/player/${f.playerId}`} className="font-medium !no-underline text-slate-900 hover:!underline">{displayName(f.player.fullName)}</Link>
                    <ul className="!ml-0 mt-1 space-y-0.5 text-sm text-slate-600">
                      {cur.length === 0 && <li className="!ml-0 !list-none">No handicap on file.</li>}
                      {cur.map((e) => (
                        <li key={e.key} className="!ml-0 !list-none">
                          <b className="text-slate-900">{e.committee}</b>{CATEGORY_LABEL[e.category] ? ` ${CATEGORY_LABEL[e.category]}` : ""}: <b className="text-brand">{e.text}</b>{" "}
                          <span className="text-slate-400">{e.announced ? `announced for ${fmt(e.date)}` : `from ${fmt(e.date)}`}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <FollowButton playerId={f.playerId} initial />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </InfoPage>
  );
}
