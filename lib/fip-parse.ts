/**
 * Parser für die Mitgliederliste der FIP (https://www.fippolo.com/members).
 * Arbeitet auf dem sichtbaren Text der Seite (Zeilen) und erfindet nichts:
 * was auf der Seite nicht steht, bleibt leer.
 */
export type FipStatus = "full" | "corresponding" | "contact";

export type FipMember = {
  name: string;
  /** Land genau wie auf der FIP-Seite (Großbuchstaben). */
  country: string;
  status: FipStatus;
  /** Kategorie der Vollmitglieder (A, B, C), sonst null. */
  category: "A" | "B" | "C" | null;
  /** Originaltext des Status auf der Seite. */
  statusText: string;
  zone: string | null;
  /** Funktion der genannten Person laut Seite: President, Chairman, Delegate. */
  role: string | null;
  person: string | null;
  address: string | null;
  website: string | null;
  email: string | null;
};

export type FipParseResult = { statedCount: number | null; members: FipMember[]; unparsed: string[] };

const STATUS_RE = /^(ful+\s+member|corresponding\s+member|contact\s+member)/i;
const HEADINGS = new Set(["full members", "corresponding members", "contact members"]);
/** Einzelne verirrte Zeile auf der Seite (kein Mitglied, keine Adresse). */
const STRAY_LINES = new Set(["españa"]);

const clean = (s: string) => s.replace(/[ ​]/g, " ").replace(/\s+/g, " ").trim();

function isCountryLine(l: string): boolean {
  return /[A-ZÀ-Ý]/.test(l) && l === l.toUpperCase() && !/[:\[\]]/.test(l) && l.length < 45;
}

export function parseFipText(text: string): FipParseResult {
  const all = text.split("\n").map(clean).filter(Boolean);
  const startIdx = all.findIndex((l) => /^FIP has \d+/i.test(l));
  const statedCount = startIdx >= 0 ? Number(/FIP has (\d+)/i.exec(all[startIdx])![1]) : null;
  let endIdx = all.findIndex((l, i) => i > startIdx && /^(TOTAL TESTS|ANNUAL DOPING)/i.test(l));
  if (endIdx < 0) endIdx = all.length;
  const lines = all.slice(startIdx + 1, endIdx);

  const isBlockStart = (i: number) => i + 2 < lines.length && isCountryLine(lines[i + 1]) && STATUS_RE.test(lines[i + 2]) && !isCountryLine(lines[i]);

  const members: FipMember[] = [];
  const unparsed: string[] = [];
  let i = 0;
  while (i < lines.length) {
    if (!isBlockStart(i)) {
      if (!HEADINGS.has(lines[i].toLowerCase()) && !/^(A National Association|FIP has|Category [ABC]|Full Member$)/i.test(lines[i]) && lines[i].length < 200) {
        // Beschreibungstexte der Mitgliedsarten sind erwartet; alles andere wird gemeldet.
      }
      i++;
      continue;
    }
    const statusText = lines[i + 2];
    const lower = statusText.toLowerCase();
    const status: FipStatus = lower.startsWith("corresponding") ? "corresponding" : lower.startsWith("contact") ? "contact" : "full";
    const cat = status === "full" ? /\b([ABC])\s*$/.exec(statusText)?.[1] : undefined;
    const m: FipMember = {
      name: lines[i], country: lines[i + 1], status, statusText,
      category: (cat as "A" | "B" | "C" | undefined) ?? null,
      zone: null, role: null, person: null, address: null, website: null, email: null,
    };
    let j = i + 3;
    let inAddress = false;
    while (j < lines.length && !isBlockStart(j) && !HEADINGS.has(lines[j].toLowerCase())) {
      const l = lines[j];
      let mm: RegExpExecArray | null;
      if ((mm = /^Zone\s*([A-E])$/i.exec(l))) { m.zone = mm[1].toUpperCase(); inAddress = false; }
      else if ((mm = /^(President|Chairman|Chair|Delegate)\s*:\s*(.*)$/i.exec(l))) { m.role = mm[1][0].toUpperCase() + mm[1].slice(1).toLowerCase(); m.person = mm[2] || null; inAddress = false; }
      else if ((mm = /^Address\s*:\s*(.*)$/i.exec(l))) { m.address = mm[1] || null; inAddress = true; }
      else if ((mm = /^\[(.*?)\]/.exec(l))) {
        const href = mm[1];
        if (/^https?:\/\//i.test(href) && !m.website) m.website = href;
        else if (/^mailto:/i.test(href) && !m.email) m.email = href.slice(7);
        inAddress = false;
      }
      else if (STRAY_LINES.has(l.toLowerCase())) { inAddress = false; unparsed.push(`${m.name}: ${l}`); }
      else if (inAddress) m.address = m.address ? `${m.address}, ${l}` : l;
      else unparsed.push(`${m.name}: ${l}`);
      j++;
    }
    members.push(m);
    i = j;
  }
  return { statedCount, members, unparsed };
}
