/** Kleingeschrieben, ohne Akzente, einfache Leerzeichen: Grundlage der Suche. */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** "PIERANDREA FILIPPO MULLER" -> "Pierandrea Filippo Muller" (nur Anzeige). */
export function displayName(s: string): string {
  return s
    .toLowerCase()
    .replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** Handicap mit Vorzeichen: 8 -> "+8", 0 -> "0", -1 -> "-1". */
export function formatHandicap(v: number): string {
  const s = Number.isInteger(v) ? String(v) : v.toFixed(1);
  return v > 0 ? `+${s}` : s.replace("-", "−");
}

/** ISO-Alpha-2 -> Flaggen-Emoji. */
export function flag(code?: string | null): string {
  if (!code || code.length !== 2) return "";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export const CATEGORY_LABEL: Record<string, string> = {
  GENERAL: "General",
  MEN: "Men",
  WOMEN: "Women",
  ARENA: "Arena",
  UNSPECIFIED: "",
};
