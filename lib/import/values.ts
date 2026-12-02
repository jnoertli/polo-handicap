/** Werte aus Listen robust lesen. Nichts wird geraten: Unlesbares wird gemeldet. */

export type HcpParse =
  | { kind: "value"; value: number }
  | { kind: "empty" }
  | { kind: "unknown"; raw: string } // z. B. "?" oder "-": die Liste nennt bewusst keinen Wert
  | { kind: "invalid"; raw: string };

export const HCP_MIN = -10;
export const HCP_MAX = 15;

export function parseHandicap(raw: string | null | undefined): HcpParse {
  const s = (raw ?? "").trim();
  if (s === "") return { kind: "empty" };
  if (/^(\?+|-|–|—|n\/?a|tbd|nd|k\.?a\.?)$/i.test(s)) return { kind: "unknown", raw: s };
  const n = Number(s.replace(/^\+/, "").replace(/[−–]/g, "-").replace(",", "."));
  if (!Number.isFinite(n) || n < HCP_MIN || n > HCP_MAX) return { kind: "invalid", raw: s };
  return { kind: "value", value: n };
}

/** Datum -> YYYY-MM-DD. Erlaubt TT.MM.JJJJ, TT/MM/JJJJ, TT-MM-JJJJ und JJJJ-MM-TT. */
export function parseDate(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim();
  let y: number, m: number, d: number;
  let mm: RegExpExecArray | null;
  if ((mm = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s))) { d = +mm[1]; m = +mm[2]; y = +mm[3]; }
  else if ((mm = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) { y = +mm[1]; m = +mm[2]; d = +mm[3]; }
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

/** Geburtsjahr aus Datum oder Jahreszahl; nur das Jahr wird gespeichert. */
export function parseBirthYear(raw: string | null | undefined): number | null {
  const s = (raw ?? "").trim();
  if (/^\d{4}$/.test(s)) {
    const y = Number(s);
    return y >= 1900 && y <= new Date().getUTCFullYear() ? y : null;
  }
  const d = parseDate(s);
  if (!d) return null;
  const y = Number(d.slice(0, 4));
  return y >= 1900 && y <= new Date().getUTCFullYear() ? y : null;
}

const YES = new Set(["ja", "yes", "y", "si", "sì", "sim", "oui", "true", "1", "x", "habilitado"]);
const NO = new Set(["nein", "no", "n", "non", "nao", "não", "false", "0"]);
export function parseBool(raw: string | null | undefined): boolean | null | undefined {
  const s = (raw ?? "").trim().toLowerCase();
  if (s === "") return null; // leer: keine Angabe
  if (YES.has(s)) return true;
  if (NO.has(s)) return false;
  return undefined; // nicht lesbar
}

const NATIONALITY: Record<string, string> = {
  Alemania: "Deutschland",
  Suiza: "Schweiz",
  Austria: "Österreich",
};
export function cleanNationality(raw: string | null | undefined): string | null {
  const s = (raw ?? "").trim();
  return s === "" ? null : (NATIONALITY[s] ?? s);
}
