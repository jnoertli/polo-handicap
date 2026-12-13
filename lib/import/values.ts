/** Werte aus Listen robust lesen. Nichts wird geraten: Unlesbares wird gemeldet. */

export type HcpParse =
  | { kind: "value"; value: number; temporary?: boolean }
  | { kind: "status"; status: string } // Statuscode der Liste (z. B. NR), nur wenn die Zuordnung ihn ausdrücklich erlaubt
  | { kind: "empty" }
  | { kind: "unknown"; raw: string } // z. B. "?" oder "-": die Liste nennt bewusst keinen Wert
  | { kind: "invalid"; raw: string };

export const HCP_MIN = -10;
export const HCP_MAX = 15;

export function parseHandicap(raw: string | null | undefined, temporarySuffix = false, statusCodes: string[] = []): HcpParse {
  let s = (raw ?? "").trim();
  if (statusCodes.length && statusCodes.includes(s.toUpperCase())) return { kind: "status", status: s.toUpperCase() };
  let temporary = false;
  // Manche Listen kennzeichnen vorläufige Werte mit Zusatz „T“ (z. B. „-1T“); nur wenn die Zuordnung das ausdrücklich erlaubt.
  if (temporarySuffix && /^[+\-−–]?\d+([.,]\d+)?\s*T$/i.test(s)) { s = s.replace(/\s*T$/i, ""); temporary = true; }
  if (s === "") return { kind: "empty" };
  if (/^(\?+|-|–|—|n\/?a|tbd|nd|k\.?a\.?)$/i.test(s)) return { kind: "unknown", raw: s };
  const n = Number(s.replace(/^\+/, "").replace(/[−–]/g, "-").replace(",", "."));
  if (!Number.isFinite(n) || n < HCP_MIN || n > HCP_MAX) return { kind: "invalid", raw: s };
  return temporary ? { kind: "value", value: n, temporary } : { kind: "value", value: n };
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

// Gleiche Länder unter verschiedenen Schreibweisen (Code, Landessprachen) auf einen Schlüssel bringen.
const COUNTRY_ALIASES: string[][] = [
  ["ch", "che", "sui", "suiza", "schweiz", "switzerland", "suisse", "svizzera"],
  ["de", "deu", "ger", "alemania", "deutschland", "germany", "allemagne", "germania"],
  ["at", "aut", "austria", "osterreich", "österreich", "autriche"],
  ["ar", "arg", "argentina", "argentinien"],
  ["it", "ita", "italia", "italy", "italien", "italie"],
  ["gb", "gbr", "uk", "england", "united kingdom", "great britain", "reino unido", "grossbritannien"],
  ["us", "usa", "united states", "estados unidos", "vereinigte staaten"],
  ["es", "esp", "espana", "españa", "spain", "spanien"],
  ["fr", "fra", "francia", "france", "frankreich"],
  ["br", "bra", "brasil", "brazil", "brasilien"],
  ["cl", "chl", "chi", "chile"],
  ["mx", "mex", "mexico", "méxico", "mexiko"],
  ["au", "aus", "australia", "australien"],
  ["nz", "nzl", "new zealand", "neuseeland"],
  ["in", "ind", "india", "indien"],
  ["ae", "uae", "are", "united arab emirates", "emiratos arabes unidos"],
  ["pt", "prt", "por", "portugal"],
  ["nl", "nld", "ned", "netherlands", "holland", "niederlande"],
  ["be", "bel", "belgium", "belgien"],
  ["za", "zaf", "rsa", "south africa", "sudafrica", "südafrika"],
  ["ca", "can", "canada", "kanada"],
  ["uy", "ury", "uruguay"],
  ["pe", "per", "peru"],
  ["co", "col", "colombia", "kolumbien"],
  ["ru", "rus", "russia", "russland"],
  ["ie", "irl", "ireland", "irland"],
  ["pk", "pak", "pakistan"],
  ["se", "swe", "sweden", "schweden"],
  ["dk", "dnk", "den", "denmark", "danemark", "dänemark"],
];

/** Mögliche Länder einer Nationalitätsangabe (auch "ARG/ITA"), als normalisierte Schlüssel. */
export function nationalityKeys(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[\/,;&]|\bund\b|\band\b/i)
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
    .map((p) => COUNTRY_ALIASES.find((a) => a.includes(p))?.[0] ?? p);
}

export function nationalitiesAgree(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = nationalityKeys(a), y = nationalityKeys(b);
  return x.some((k) => y.includes(k));
}
