import type { PrismaClient } from "@prisma/client";

/** Entscheidung zu einem Dubletten-Verdacht. "same": B wird in A zusammengeführt. "distinct": zwei verschiedene Personen. */
export async function resolveCandidate(prisma: PrismaClient, id: number, action: "same" | "distinct") {
  return prisma.$transaction(async (tx) => {
    const c = await tx.duplicateCandidate.findUniqueOrThrow({ where: { id } });
    if (c.status !== "PENDING") throw new Error("Already decided.");

    if (action === "distinct") {
      await tx.duplicateCandidate.update({ where: { id }, data: { status: "DISTINCT" } });
    } else {
      const a = await tx.player.findUniqueOrThrow({ where: { id: c.playerAId } });
      const b = await tx.player.findUniqueOrThrow({ where: { id: c.playerBId } });
      const hb = await tx.handicap.findMany({ where: { playerId: b.id } });
      const ha = await tx.handicap.findMany({ where: { playerId: a.id } });
      const clash = hb.find((x) => ha.some((y) => y.listId === x.listId && y.category === x.category));
      if (clash) throw new Error("Both players have a handicap in the same list and category. They cannot be the same person.");
      await tx.handicap.updateMany({ where: { playerId: b.id }, data: { playerId: a.id } });
      await tx.player.update({
        where: { id: a.id },
        data: { birthYear: a.birthYear ?? b.birthYear, nationality: a.nationality ?? b.nationality },
      });
      // Andere offene Verdachtsfälle von B auf A umhängen (Duplikate/Selbstbezug entfernen)
      const others = await tx.duplicateCandidate.findMany({ where: { id: { not: id }, OR: [{ playerAId: b.id }, { playerBId: b.id }] } });
      for (const o of others) {
        const other = o.playerAId === b.id ? o.playerBId : o.playerAId;
        const [x, y] = [a.id, other].sort((m, n) => m - n);
        const exists = other !== a.id && (await tx.duplicateCandidate.findUnique({ where: { playerAId_playerBId: { playerAId: x, playerBId: y } } }));
        if (other === a.id || exists) await tx.duplicateCandidate.delete({ where: { id: o.id } });
        else await tx.duplicateCandidate.update({ where: { id: o.id }, data: { playerAId: x, playerBId: y } });
      }
      await tx.duplicateCandidate.delete({ where: { id } });
      await tx.player.delete({ where: { id: b.id } });
    }
    // needsReview nur dort lassen, wo noch offene Fälle bestehen
    const open = await tx.duplicateCandidate.findMany({ where: { status: "PENDING" }, select: { playerAId: true, playerBId: true } });
    const ids = new Set(open.flatMap((o) => [o.playerAId, o.playerBId]));
    await tx.player.updateMany({ where: { needsReview: true, id: { notIn: [...ids] } }, data: { needsReview: false } });
  });
}
