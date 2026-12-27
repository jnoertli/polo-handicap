import type { PrismaClient } from "@prisma/client";
import { firstGiven, nameKeyParts, nameRelation, nameTokens, normalize, surnameAnchor } from "./text";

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
      const snap = (p: typeof a) => ({ firstName: p.firstName, lastName: p.lastName, fullName: p.fullName, searchName: p.searchName, nameKey: p.nameKey, birthYear: p.birthYear, nationality: p.nationality, needsReview: p.needsReview });
      await tx.mergeLog.create({ data: { keptPlayerId: a.id, removed: snap(b), kept: snap(a), handicapIds: hb.map((x) => x.id) } });
      await tx.handicap.updateMany({ where: { playerId: b.id }, data: { playerId: a.id } });
      // Folgen von B auf A übertragen (Doppelte entfallen; Stand neu gemeldet, damit nichts doppelt gemailt wird)
      const fa = new Set((await tx.playerFollow.findMany({ where: { playerId: a.id }, select: { userId: true } })).map((f) => f.userId));
      for (const f of await tx.playerFollow.findMany({ where: { playerId: b.id } })) {
        if (fa.has(f.userId)) await tx.playerFollow.delete({ where: { id: f.id } });
        else await tx.playerFollow.update({ where: { id: f.id }, data: { playerId: a.id, reported: {} } });
      }
      await tx.player.update({
        where: { id: a.id },
        data: {
          birthYear: a.birthYear ?? b.birthYear,
          nationality: a.nationality ?? b.nationality,
          // Den vollständigeren Namen behalten (z. B. mit zweitem Vornamen)
          ...(b.nameKey.split(" ").length > a.nameKey.split(" ").length
            ? { fullName: b.fullName, firstName: b.firstName, lastName: b.lastName, searchName: b.searchName, nameKey: b.nameKey }
            : {}),
        },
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

/**
 * Sucht in der bestehenden Datenbank Spieler, die sich nur durch Zusätze wie (H)/(N)/Jnr unterscheiden
 * (oder gleich heißen) und legt dafür Prüffälle an. Es wird nichts zusammengeführt.
 */
export async function scanDuplicates(prisma: PrismaClient): Promise<{ created: number; groups: number }> {
  // Suchname und Namensschlüssel zuerst aus dem Namen neu berechnen (macht Altdaten konsistent)
  const all = await prisma.player.findMany({ select: { id: true, fullName: true, firstName: true, lastName: true, searchName: true, nameKey: true } });
  const stale = all.filter((p) => p.searchName !== normalize(p.fullName) || p.nameKey !== nameKeyParts(p.firstName, p.lastName));
  for (let i = 0; i < stale.length; i += 200) {
    await prisma.$transaction(
      stale.slice(i, i + 200).map((p) => prisma.player.update({ where: { id: p.id }, data: { searchName: normalize(p.fullName), nameKey: nameKeyParts(p.firstName, p.lastName) } })),
    );
  }
  const players = await prisma.player.findMany({ select: { id: true, nameKey: true, lastName: true, firstName: true } });
  const groups = new Map<string, { id: number; key: string; first: string }[]>();
  for (const p of players) {
    const a = surnameAnchor(p.lastName);
    if (!a) continue;
    const m = { id: p.id, key: p.nameKey, first: firstGiven(p.firstName) };
    groups.set(a, [...(groups.get(a) ?? []), m]);
    // Vertauschte Reihenfolge (Liste „Nachname Vorname“ ohne Option „Surname comes first“ importiert):
    // zusätzlich unter dem ersten Wort des Vornamens eintragen, damit das Paar trotzdem gefunden wird.
    const swapped = nameTokens(p.firstName)[0];
    if (swapped && swapped !== a) groups.set(swapped, [...(groups.get(swapped) ?? []), m]);
    // Zwei Nachnamen (Spanien/Südamerika: „Adán Chocano“): auch unter dem ersten Nachnamen gruppieren
    const firstSur = nameTokens(p.lastName)[0];
    if (firstSur && firstSur !== a && firstSur !== swapped) groups.set(firstSur, [...(groups.get(firstSur) ?? []), m]);
  }
  const existing = await prisma.duplicateCandidate.findMany({ select: { playerAId: true, playerBId: true } });
  const have = new Set(existing.map((c) => `${c.playerAId}:${c.playerBId}`));
  const data: { playerAId: number; playerBId: number; reason: string }[] = [];
  let gcount = 0;
  for (const [anchor, members] of groups) {
    if (members.length < 2 || members.length > 400) continue; // riesige Gruppen sind kein sinnvoller Verdacht
    members.sort((a, b) => a.id - b.id);
    let any = false;
    for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) {
      const rel = nameRelation(members[i].key, members[j].key);
      const pair = `${members[i].id}:${members[j].id}`;
      if (!rel || have.has(pair)) continue;
      if (rel !== "equal" && members[i].first !== members[j].first) {
        // z. B. "Eva Mueller" vs "Dora Eva Muller": kein gleicher erster Vorname. Ausnahme vertauschte Reihenfolge:
        // der erste Vorname des längeren Namens kommt im kürzeren Namen vor ("Müller Pierandrea" / "Pierandrea Filippo Muller").
        const [short, long] = members[i].key.split(" ").length <= members[j].key.split(" ").length ? [members[i], members[j]] : [members[j], members[i]];
        if (!short.key.split(" ").includes(long.first)) continue;
      }
      have.add(pair);
      any = true;
      data.push({ playerAId: members[i].id, playerBId: members[j].id, reason: `Related names around surname "${anchor}" (${rel === "equal" ? "same name" : "middle name, spelling or suffix like H/N/Jnr differs"}). Found by scan.` });
    }
    if (any) gcount++;
  }
  for (let i = 0; i < data.length; i += 500) await prisma.duplicateCandidate.createMany({ data: data.slice(i, i + 500), skipDuplicates: true });
  const flagged = [...new Set(data.flatMap((d) => [d.playerAId, d.playerBId]))];
  if (flagged.length) await prisma.player.updateMany({ where: { id: { in: flagged } }, data: { needsReview: true } });
  return { created: data.length, groups: gcount };
}

type Snap = { firstName: string; lastName: string; fullName: string; searchName: string; nameKey: string; birthYear: number | null; nationality: string | null; needsReview: boolean };

const orderedPair = (x: number, y: number) => (x < y ? { playerAId: x, playerBId: y } : { playerAId: y, playerBId: x });

/** Merkt zwei Spieler als „verschiedene Personen“ vor, damit der Scan sie nicht erneut vorschlägt. */
async function markDistinct(tx: Pick<PrismaClient, "duplicateCandidate">, x: number, y: number, reason: string) {
  const pair = orderedPair(x, y);
  const exists = await tx.duplicateCandidate.findUnique({ where: { playerAId_playerBId: pair } });
  if (exists) await tx.duplicateCandidate.update({ where: { id: exists.id }, data: { status: "DISTINCT" } });
  else await tx.duplicateCandidate.create({ data: { ...pair, reason, status: "DISTINCT" } });
}

/**
 * Teilt einen Spieler: die gewählten Handicaps wandern zu einem NEUEN Spieler (z. B. der Sohn, der fälschlich mit dem Vater
 * zusammengeführt wurde). Mindestens ein Handicap bleibt beim ursprünglichen Spieler. Geburtsjahr und Nationalität des neuen
 * Spielers bleiben leer (unbekannt). Beide werden als „verschiedene Personen“ vermerkt.
 */
export async function splitPlayer(prisma: PrismaClient, args: { playerId: number; handicapIds: number[]; firstName: string; lastName: string }) {
  const firstName = args.firstName.trim().replace(/\s+/g, " "), lastName = args.lastName.trim().replace(/\s+/g, " ");
  if (!firstName || !lastName) throw new Error("Please enter first and last name for the new player.");
  return prisma.$transaction(async (tx) => {
    const p = await tx.player.findUniqueOrThrow({ where: { id: args.playerId } });
    const all = await tx.handicap.findMany({ where: { playerId: p.id }, select: { id: true } });
    const ids = [...new Set(args.handicapIds)].filter((id) => all.some((h) => h.id === id));
    if (!ids.length) throw new Error("Please select at least one handicap to move.");
    if (ids.length >= all.length) throw new Error("At least one handicap must stay with the original player.");
    const fullName = `${firstName} ${lastName}`;
    const created = await tx.player.create({
      data: { firstName, lastName, fullName, searchName: normalize(fullName), nameKey: nameKeyParts(firstName, lastName), birthYear: null, nationality: null, needsReview: false },
    });
    await tx.handicap.updateMany({ where: { id: { in: ids } }, data: { playerId: created.id } });
    await markDistinct(tx, p.id, created.id, "Split manually: different people with the same name");
    return { newPlayerId: created.id, moved: ids.length };
  });
}

/**
 * Verschiebt ein einzelnes Handicap zwischen den beiden Spielern eines Prüfpaars (z. B. Vater/Sohn, deren Handicaps vertauscht zugeordnet wurden).
 * Nur innerhalb des Paars; scheitert, wenn der Zielspieler in derselben Liste und Kategorie schon ein Handicap hat.
 */
export async function moveHandicapInPair(prisma: PrismaClient, args: { candidateId: number; handicapId: number; toPlayerId: number }) {
  return prisma.$transaction(async (tx) => {
    const c = await tx.duplicateCandidate.findUniqueOrThrow({ where: { id: args.candidateId } });
    if (args.toPlayerId !== c.playerAId && args.toPlayerId !== c.playerBId) throw new Error("The target is not part of this pair.");
    const h = await tx.handicap.findUnique({ where: { id: args.handicapId } });
    if (!h || (h.playerId !== c.playerAId && h.playerId !== c.playerBId)) throw new Error("This handicap does not belong to the pair.");
    if (h.playerId === args.toPlayerId) return { moved: 0 };
    const clash = await tx.handicap.findFirst({ where: { playerId: args.toPlayerId, listId: h.listId, category: h.category } });
    if (clash) throw new Error("The other player already has a handicap in the same list and category.");
    await tx.handicap.update({ where: { id: h.id }, data: { playerId: args.toPlayerId } });
    return { moved: 1 };
  });
}

/** Löscht ein einzelnes Handicap eines der beiden Spieler eines Prüfpaars (unwiderruflich; Liste und Spieler bleiben). */
export async function deleteHandicapInPair(prisma: PrismaClient, args: { candidateId: number; handicapId: number }) {
  return prisma.$transaction(async (tx) => {
    const c = await tx.duplicateCandidate.findUniqueOrThrow({ where: { id: args.candidateId } });
    const h = await tx.handicap.findUnique({ where: { id: args.handicapId } });
    if (!h || (h.playerId !== c.playerAId && h.playerId !== c.playerBId)) throw new Error("This handicap does not belong to the pair.");
    await tx.handicap.delete({ where: { id: h.id } });
    return { deleted: 1 };
  });
}

/** Macht eine Zusammenführung rückgängig: der entfernte Spieler wird neu angelegt, seine Handicaps wandern zurück. */
export async function undoMerge(prisma: PrismaClient, logId: number) {
  return prisma.$transaction(async (tx) => {
    const log = await tx.mergeLog.findUniqueOrThrow({ where: { id: logId } });
    if (log.undoneAt) throw new Error("Already undone.");
    const removed = log.removed as Snap, kept = log.kept as Snap;
    const keptPlayer = await tx.player.findUnique({ where: { id: log.keptPlayerId } });
    if (!keptPlayer) throw new Error("The merged player no longer exists.");
    const restored = await tx.player.create({ data: { ...removed } });
    const moved = await tx.handicap.updateMany({ where: { id: { in: log.handicapIds }, playerId: keptPlayer.id }, data: { playerId: restored.id } });
    await tx.player.update({ where: { id: keptPlayer.id }, data: { ...kept } });
    await markDistinct(tx, keptPlayer.id, restored.id, "Merge undone: different people");
    await tx.mergeLog.update({ where: { id: log.id }, data: { undoneAt: new Date() } });
    return { restoredPlayerId: restored.id, moved: moved.count };
  });
}

/** Löscht einen Spieler vollständig samt allen Handicaps (unwiderruflich). Prüfkandidaten werden per Kaskade entfernt. */
export async function deletePlayer(prisma: PrismaClient, playerId: number) {
  return prisma.$transaction(async (tx) => {
    const p = await tx.player.findUnique({ where: { id: playerId }, select: { id: true, fullName: true } });
    if (!p) throw new Error("Player not found.");
    const h = await tx.handicap.deleteMany({ where: { playerId } });
    await tx.player.delete({ where: { id: playerId } });
    return { name: p.fullName, handicaps: h.count };
  });
}
