import type { PrismaClient } from "@prisma/client";
import { nationalitiesAgree } from "./import/values";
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
      await tx.handicap.updateMany({ where: { playerId: b.id }, data: { playerId: a.id } });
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

type SafePlayer = { id: number; birthYear: number | null; nationality: string | null; nameKey: string };

/** Sicheres Paar: gleicher Namensschlüssel, Geburtsjahr nur einseitig bekannt, Nationalität stimmt überein. */
export function isSafePair(a: SafePlayer, b: SafePlayer): boolean {
  return a.nameKey === b.nameKey && (a.birthYear === null) !== (b.birthYear === null) && nationalitiesAgree(a.nationality, b.nationality);
}

/** Beweisbar verschieden: beide Geburtsjahre bekannt und unterschiedlich. */
export function isConflict(a: SafePlayer, b: SafePlayer): boolean {
  return a.birthYear !== null && b.birthYear !== null && a.birthYear !== b.birthYear;
}

/**
 * Führt ALLE offenen Paare zusammen (ausdrücklich vom Admin angeordnet), außer
 * - Paaren mit verschiedenen, bekannten Geburtsjahren (beweisbar verschiedene Personen) und
 * - Paaren, die nicht zusammengeführt werden können (gleiche Liste und Kategorie doppelt belegt).
 * Diese bleiben zur Einzelprüfung offen.
 */
export async function mergeAllPairs(prisma: PrismaClient): Promise<{ merged: number; skippedBirthYear: number; skippedOther: number }> {
  const ids = (await prisma.duplicateCandidate.findMany({ where: { status: "PENDING" }, select: { id: true }, orderBy: { id: "asc" } })).map((c) => c.id);
  let merged = 0, skippedBirthYear = 0, skippedOther = 0;
  for (const id of ids) {
    const c = await prisma.duplicateCandidate.findUnique({ where: { id }, include: { playerA: true, playerB: true } });
    if (!c || c.status !== "PENDING") continue; // durch einen früheren Merge schon erledigt
    if (isConflict(c.playerA, c.playerB)) { skippedBirthYear++; continue; }
    try { await resolveCandidate(prisma, id, "same"); merged++; } catch { skippedOther++; }
  }
  return { merged, skippedBirthYear, skippedOther };
}

/** Führt alle offenen sicheren Paare zusammen, in denen beide Spieler in genau diesem einen offenen Fall vorkommen. */
export async function mergeSafePairs(prisma: PrismaClient): Promise<{ merged: number; skipped: number }> {
  const cands = await prisma.duplicateCandidate.findMany({ where: { status: "PENDING" }, include: { playerA: true, playerB: true } });
  const count = new Map<number, number>();
  for (const c of cands) for (const id of [c.playerAId, c.playerBId]) count.set(id, (count.get(id) ?? 0) + 1);
  let merged = 0, skipped = 0;
  for (const c of cands) {
    if (!isSafePair(c.playerA, c.playerB) || count.get(c.playerAId) !== 1 || count.get(c.playerBId) !== 1) { skipped++; continue; }
    try { await resolveCandidate(prisma, c.id, "same"); merged++; } catch { skipped++; }
  }
  return { merged, skipped };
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

/**
 * Führt Spieler zusammen, die nach Namensabgleich (Müller = Muller = Mueller, Reihenfolge egal) exakt gleich heißen.
 * Zuerst werden Suchname/Schlüssel neu berechnet und Prüffälle angelegt, dann alle Paare mit gleichem Namensschlüssel
 * zusammengeführt, außer bei Widerspruch: zwei verschiedene bekannte Geburtsjahre, zwei verschiedene bekannte
 * Nationalitäten oder ein Handicap in derselben Liste und Kategorie (dann sind es zwei Personen).
 * Namenszusätze wie (H)/(N)/Jnr zählen nicht als gleicher Name.
 */
export async function mergeSameNames(prisma: PrismaClient): Promise<{
  merged: number; skippedBirthYear: number; skippedNationality: number; skippedClub: number; skippedUnconfirmed: number; skippedOther: number;
}> {
  await scanDuplicates(prisma);
  const ids = (await prisma.duplicateCandidate.findMany({ where: { status: "PENDING" }, select: { id: true }, orderBy: { id: "asc" } })).map((c) => c.id);
  let merged = 0, skippedBirthYear = 0, skippedNationality = 0, skippedClub = 0, skippedUnconfirmed = 0, skippedOther = 0;
  const clubsOf = async (playerId: number) =>
    (await prisma.handicap.findMany({ where: { playerId, club: { not: null } }, select: { club: true } })).map((h) => (h.club as string).trim().toLowerCase());
  const clubMatch = (x: string[], y: string[]) => x.some((a) => y.some((b) => a === b || (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a)))));

  for (const id of ids) {
    const c = await prisma.duplicateCandidate.findUnique({ where: { id }, include: { playerA: true, playerB: true } });
    if (!c || c.status !== "PENDING") continue;
    const rel = nameRelation(c.playerA.nameKey, c.playerB.nameKey);
    if (rel === "subset" && firstGiven(c.playerA.firstName) !== firstGiven(c.playerB.firstName)) continue;
    if (rel !== "equal" && rel !== "subset") continue; // Zusätze (H)/(N)/Jnr unterscheiden sich: bleibt zur Einzelprüfung
    if (isConflict(c.playerA, c.playerB)) { skippedBirthYear++; continue; }
    const natBoth = !!(c.playerA.nationality && c.playerB.nationality);
    if (natBoth && !nationalitiesAgree(c.playerA.nationality, c.playerB.nationality)) { skippedNationality++; continue; }

    if (rel === "subset") {
      // Ein Namensteil (z. B. zweiter Vorname) fehlt: nur dieselbe Person, wenn alle vergleichbaren Angaben übereinstimmen
      // und mindestens eine Angabe das bestätigt. Sonst bleibt es zur Einzelprüfung.
      const [ca, cb] = [await clubsOf(c.playerAId), await clubsOf(c.playerBId)];
      const clubBoth = ca.length > 0 && cb.length > 0;
      if (clubBoth && !clubMatch(ca, cb)) { skippedClub++; continue; }
      const confirmed =
        (c.playerA.birthYear !== null && c.playerA.birthYear === c.playerB.birthYear) ||
        (natBoth) || // Übereinstimmung wurde oben bereits geprüft
        (clubBoth);
      if (!confirmed) { skippedUnconfirmed++; continue; }
    }
    try { await resolveCandidate(prisma, id, "same"); merged++; } catch { skippedOther++; }
  }
  return { merged, skippedBirthYear, skippedNationality, skippedClub, skippedUnconfirmed, skippedOther };
}
