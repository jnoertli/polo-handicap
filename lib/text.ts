/**
 * Kleingeschrieben, ohne Akzente, einfache Leerzeichen: Grundlage der Suche und des Namensabgleichs.
 * Schreibvarianten werden gleichgesetzt: Müller = Muller = Mueller, Schäfer = Schaefer, Strauß = Strauss, Møller = Moller.
 * Bindestriche trennen Namensteile („Klein-Bölting“ = „Klein Boelting“, Migration 20261231000000_hyphen_names).
 * (Die Migration 20261204000000_name_folding macht für bestehende Daten dasselbe.)
 */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/æ/g, "ae")
    .replace(/œ/g, "oe")
    .replace(/ø/g, "o")
    .replace(/đ/g, "d")
    .replace(/ł/g, "l")
    .replace(/ae/g, "a")
    .replace(/oe/g, "o")
    .replace(/ue/g, "u")
    .replace(/[-\u2010-\u2015]/g, " ")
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

/** Wert oder Statuscode (z. B. NR) für die Anzeige. */
export function formatHcp(value: number | null, status?: string | null): string {
  return status ? status : value === null ? "" : formatHandicap(value);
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
  MEN_ARENA: "Men Arena",
  WOMEN_ARENA: "Women Arena",
  AMATEUR: "Amateur",
  YOUTH: "Youth",
  MIXED: "Mixed",
  UNSPECIFIED: "",
};

/** Namensteile: ohne Akzente, klein, ohne Apostrophe; Bindestrich und Satzzeichen trennen Teile („Klein-Bölting“ = „Klein Boelting“). */
export function nameTokens(s: string): string[] {
  const t = normalize(s)
    .replace(/['\u2019`\u00b4]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return [...new Set(t)];
}

export const NAME_SUFFIXES = new Set(["h", "n", "jr", "jnr", "junior", "sr", "snr", "senior", "ii", "iii", "iv"]);

/**
 * Namensschlüssel ohne Zusätze wie "(H)", "(N)", "Jnr", "Sr": nur für Verdachtsfälle.
 * "Adolfo (H) Cambiaso" (AAP) und "Adolfo Cambiaso Jnr" (HPA) landen so beim selben Basisschlüssel,
 * werden aber nie automatisch gleichgesetzt, weil Vater und Sohn denselben Namen tragen können.
 */
export function baseNameKey(key: string): string {
  return key.split(" ").filter((t) => t && !NAME_SUFFIXES.has(t)).join(" ");
}

/** Sortierte Namensteile: "Abbott William Keith" und "William Keith Abbott" ergeben denselben Schlüssel. */
export function nameKey(s: string): string {
  return nameTokens(s).sort().join(" ");
}

/** Wie normalize(), aber ohne ae/oe/ue-Angleichung: für Vornamen, die exakt stimmen müssen. */
function plainTokens(s: string): string[] {
  const t = s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/æ/g, "ae")
    .replace(/œ/g, "oe")
    .replace(/ø/g, "o")
    .replace(/đ/g, "d")
    .replace(/ł/g, "l")
    .replace(/['\u2019`\u00b4]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return t;
}

/** Erster Vorname (ohne Akzente, exakt): bei fehlendem zweiten Vornamen muss er übereinstimmen. */
export function firstGiven(firstName: string): string {
  return plainTokens(firstName)[0] ?? "";
}

/**
 * Schlüssel für den Spielerabgleich: Vornamen müssen exakt stimmen (nur Akzente egal),
 * beim Nachnamen werden Schreibweisen gleichgesetzt (Müller = Muller = Mueller).
 * Reihenfolge der Namensteile ist egal.
 */
export function nameKeyParts(firstName: string, lastName: string): string {
  return [...new Set([...plainTokens(firstName), ...nameTokens(lastName)])].sort().join(" ");
}

/** Ankerwort des Nachnamens: letztes Wort ohne Zusatz wie Jnr/Sr (Mueller -> "muller"). */
export function surnameAnchor(lastName: string): string {
  const t = nameTokens(lastName).filter((x) => !NAME_SUFFIXES.has(x));
  return t[t.length - 1] ?? "";
}

/**
 * Wie verwandt sind zwei Namensschlüssel?
 * "equal": identisch. "subset": ein Name enthält alle Teile des anderen (z. B. fehlender zweiter Vorname:
 * "Pierandrea Mueller" / "Pierandrea Filippo Muller"). "suffix": wie "subset", aber Zusätze wie (H)/(N)/Jnr
 * unterscheiden sich, das ist nie sicher. null: nicht verwandt.
 */
export function nameRelation(keyA: string, keyB: string): "equal" | "subset" | "suffix" | null {
  if (keyA === keyB) return "equal";
  const split = (k: string) => {
    const all = k.split(" ").filter(Boolean);
    return { base: all.filter((t) => !NAME_SUFFIXES.has(t)), suf: all.filter((t) => NAME_SUFFIXES.has(t)) };
  };
  const a = split(keyA), b = split(keyB);
  if (a.base.length < 2 || b.base.length < 2) return null;
  const within = (x: string[], y: string[]) => x.every((t) => y.includes(t));
  if (!(within(a.base, b.base) || within(b.base, a.base))) return null;
  const sameSuffix = a.suf.length === b.suf.length && within(a.suf, b.suf);
  return sameSuffix ? "subset" : "suffix";
}
