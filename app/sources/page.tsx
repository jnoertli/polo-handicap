import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";
import { prisma } from "@/lib/prisma";
import { contactEmail } from "@/lib/site";
import { flag } from "@/lib/text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Data sources – HandicAPP" };

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export default async function Sources() {
  const mail = contactEmail();
  const now = new Date();
  const rows = await prisma.committee.findMany({
    where: { lists: { some: {} } },
    orderBy: [{ country: "asc" }, { name: "asc" }],
    include: { lists: { orderBy: { validFrom: "desc" }, select: { validFrom: true, note: true } } },
  }).catch(() => []);
  const counts = await prisma.$queryRaw<{ committeeId: number; n: bigint }[]>`
    SELECT l."committeeId", COUNT(DISTINCT h."playerId") AS n
    FROM "Handicap" h JOIN "HandicapList" l ON l.id = h."listId" GROUP BY l."committeeId"`.catch(() => []);
  const n = new Map(counts.map((c) => [c.committeeId, Number(c.n)]));

  return (
    <InfoPage title="Data sources" next="/sources">
      <p>Every handicap on HandicAPP comes from a list published by a national polo committee. We show the list and its date next to each handicap. Below are the committees we currently have lists from.</p>
      {rows.length === 0 ? <p>No lists yet.</p> : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="px-4 py-2">Committee</th><th className="px-4 py-2">List valid from</th><th className="px-4 py-2 text-right">Players</th></tr></thead>
            <tbody>
              {rows.map((c) => {
                const cur = c.lists.find((l) => l.validFrom <= now) ?? c.lists[0];
                return (
                  <tr key={c.id} className="border-t border-slate-100">
                    <td className="px-4 py-2"><span className="font-medium">{flag(c.countryCode)} {c.abbreviation || c.country}</span><span className="block text-slate-500">{c.name}</span></td>
                    <td className="px-4 py-2">{fmt(cur.validFrom)}</td>
                    <td className="px-4 py-2 text-right">{(n.get(c.id) ?? 0).toLocaleString("en")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <h2>Corrections and removal</h2>
      <p>Lists are shown as the committees publish them and are updated when a new list arrives. If you spot a mistake, or you are listed and want your entry removed, please write to us{mail ? <>: <a href={`mailto:${mail}`}>{mail}</a></> : <> via <a href="https://standing-rock.com" target="_blank" rel="noopener noreferrer">standing-rock.com</a></>}. We will check it with the source.</p>
      <p>See also the <a href="/privacy">privacy notice</a>.</p>
    </InfoPage>
  );
}
