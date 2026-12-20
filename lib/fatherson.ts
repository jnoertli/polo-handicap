import { baseNameKey, nameKey, nameTokens } from "@/lib/text";

const MARKERS = new Set(["h", "n", "p", "jr", "jnr", "junior", "sr", "snr", "senior", "ii", "iii", "iv"]);

type P = { fullName: string; birthYear: number | null; handicaps: { club: string | null }[] };

const norm = (c: string | null) => (c ?? "").trim().toLowerCase();

/**
 * Hinweis „möglicherweise Vater und Sohn“ für ein Paar der Prüfliste. Nur Anzeige, nie Grundlage für ein Zusammenführen.
 * Gründe: Generationszusatz (Sr/Jr/II/III/(h)/(n)/(p)) in einem der Namen, gleicher Name im selben Club,
 * verschiedene Geburtsjahre bei gleichem Namen mit mindestens 12 Jahren Abstand.
 */
export function fatherSonHints(a: P, b: P): string[] {
  const out: string[] = [];
  const marked = [a, b].filter((p) => nameTokens(p.fullName).some((t) => MARKERS.has(t)));
  if (marked.length) out.push(`generation marker in name (${marked.map((p) => `"${p.fullName}"`).join(", ")})`);

  const sameBase = baseNameKey(nameKey(a.fullName)) === baseNameKey(nameKey(b.fullName));
  if (sameBase) {
    const ca = new Set(a.handicaps.map((h) => norm(h.club)).filter(Boolean));
    const shared = [...new Set(b.handicaps.map((h) => norm(h.club)).filter((c) => c && ca.has(c)))];
    if (shared.length) out.push(`same name in the same club (${shared.join(", ")})`);
    if (a.birthYear && b.birthYear && Math.abs(a.birthYear - b.birthYear) >= 12) out.push(`same name, birth years ${a.birthYear} and ${b.birthYear}`);
  }
  return out;
}
