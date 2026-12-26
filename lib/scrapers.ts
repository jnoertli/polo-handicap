import { createHash } from "node:crypto";
import * as cheerio from "cheerio";
import type { Mapping } from "@/lib/import/engine";
import { countryToEnglish } from "@/lib/country-names-es";

/**
 * Abruf-Parser für Webseiten mit öffentlicher Spielerliste. Sie liefern eine CSV mit genau den Spaltennamen, die beim
 * ersten Import über /admin als Spalten-Zuordnung gespeichert wurden (siehe CLAUDE.md). Nur lesen, nie schreiben.
 */
export type Scraped = { csv: string; fileName: string; sourceUrl: string; players: number; /** Gültig ab (YYYY-MM-DD), wenn die Quelle es nennt */ validFrom?: string; note?: string };
export type CommitteeDefaults = { country: string; countryCode: string; abbreviation: string; name: string; website: string };
export type Scraper = { fipName: string; committee: CommitteeDefaults; mapping: Mapping; run: () => Promise<Scraped>; /** true: Die Zuordnung des Parsers ersetzt die beim Komitee gespeicherte (Parser und Spalten gehören zusammen). */ mappingFromScraper?: boolean };

const UA = "HandicAPP-scraper (public handicap list, weekly check)";
const q = (s: string | number | null | undefined) => {
  const t = String(s ?? "");
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
const toCsv = (header: string[], rows: (string | number | null)[][]) => [header, ...rows].map((r) => r.map(q).join(",")).join("\n") + "\n";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Südafrika: ganze Liste in einer Seite (Player, Club, Mixed, Ladies). */
const southAfrica: Scraper = {
  fipName: "South African Polo Association",
  committee: { country: "South Africa", countryCode: "ZA", abbreviation: "SAPA", name: "South African Polo Association", website: "https://www.sapolo.co.za" },
  mapping: { nameMode: "full", nameColumn: "Player", clubColumn: "Club", temporarySuffix: true, handicaps: [{ column: "Mixed", category: "MIXED" }, { column: "Ladies", category: "WOMEN" }] },
  async run() {
    const url = "https://www.sapolo.co.za/handicaps/";
    const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const $ = cheerio.load(await res.text());
    const rows: string[][] = [];
    $("div.inner").each((_, el) => {
      const t = (c: string) => $(el).find(`.details .${c}`).first().text().replace(/\s+/g, " ").trim();
      const player = t("player");
      if (player) rows.push([player, t("club"), t("handicap"), t("lhandicap")]);
    });
    if (rows.length < 100) throw new Error(`Only ${rows.length} rows found; page layout may have changed.`);
    return { csv: toCsv(["Player", "Club", "Mixed", "Ladies"], rows), fileName: "SAPolo_Handicaps.csv", sourceUrl: url, players: rows.length };
  },
};

/** Argentinien (AAP): Liste kommt seitenweise per POST /jugadores/filtrar (CSRF-Token + Sitzungs-Cookie). */
const argentina: Scraper = {
  fipName: "Asociacion Argentina de Polo",
  committee: { country: "Argentina", countryCode: "AR", abbreviation: "AAP", name: "Asociación Argentina de Polo", website: "https://www.aapolo.com" },
  mapping: {
    nameMode: "full", nameColumn: "Name", clubColumn: "Club", nationalityColumn: "Nationality", birthColumn: "Birthdate", validUntilColumn: "Valid until", enabledColumn: "Eligible", temporarySuffix: true,
    handicaps: [{ column: "HCP General", category: "GENERAL" }, { column: "HCP Women", category: "WOMEN" }, { column: "HCP Amateur", category: "AMATEUR" }, { column: "HCP Youth", category: "YOUTH" }],
  },
  /** Der Parser liefert immer genau diese Spalten; deshalb gilt seine Zuordnung, auch wenn beim Import von Hand eine andere gespeichert wurde. */
  mappingFromScraper: true,
  async run() {
    const base = "https://www.aapolo.com";
    const first = await fetch(`${base}/jugadores`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(30_000) });
    if (!first.ok) throw new Error(`HTTP ${first.status}`);
    const cookie = first.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    const token = /csrfToken = '([^']+)'/.exec(await first.text())?.[1];
    if (!token) throw new Error("CSRF token not found; page layout may have changed.");
    type P = { id: number; nombre: string; fec_nacimiento: string | null; nombre_club: string | null; nombre_pais: string | null; fec_hasta: string | null; habilitado: number; handicaps: { nro_handicap: number; tipo_handicap: string }[] };
    const all: P[] = [];
    for (let page = 1; page < 200; page++) {
      await sleep(1500);
      const res = await fetch(`${base}/jugadores/filtrar`, {
        method: "POST", signal: AbortSignal.timeout(60_000),
        headers: { "user-agent": UA, "content-type": "application/json", accept: "application/json", "x-requested-with": "XMLHttpRequest", "x-csrf-token": token, referer: `${base}/jugadores`, cookie },
        body: JSON.stringify({ page, per_page: 50, nombre: null, tipo_handicap: null, nro_handicap: null, cod_club: null, cod_genero: null }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} on page ${page}`);
      const d = (await res.json()).data as { data: P[]; load_more: boolean };
      all.push(...d.data);
      if (!d.load_more || !d.data.length) break;
    }
    const seen = new Set<number>();
    const rows: (string | number | null)[][] = [];
    for (const p of all) {
      if (seen.has(p.id) || /^INFORMACION AAP$/i.test(p.nombre)) continue; // Platzhalter-Konto der Quelle
      seen.add(p.id);
      const h = (t: string) => p.handicaps.find((x) => x.tipo_handicap === t)?.nro_handicap ?? "";
      rows.push([p.nombre, p.fec_nacimiento?.slice(0, 10) ?? "", countryToEnglish(p.nombre_pais), p.nombre_club, h("General"), h("Femenino"), h("Amateur"), h("Juvenil"), p.fec_hasta, p.habilitado ? "Yes" : "No"]);
    }
    rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    if (rows.length < 1000) throw new Error(`Only ${rows.length} players found; source layout may have changed.`);
    return { csv: toCsv(["Name", "Birthdate", "Nationality", "Club", "HCP General", "HCP Women", "HCP Amateur", "HCP Youth", "Valid until", "Eligible"], rows), fileName: "AAP_jugadores.csv", sourceUrl: `${base}/jugadores`, players: rows.length };
  },
};

const MONTHS: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };

/** Australien (APF): PDF „Handicaps Alphabetical Order“ mit zwei Spaltenpaaren (aktuell / neu). Es wird das neue Paar gelesen; „Gültig ab“ = erster Tag des Monats aus der Kopfzeile (z. B. „Dec 2026“). */
const australia: Scraper = {
  fipName: "Australian Polo Federation",
  committee: { country: "Australia", countryCode: "AU", abbreviation: "APF", name: "Australian Polo Federation", website: "https://www.australianpolo.com.au" },
  mapping: { nameMode: "split", firstNameColumn: "First Name", lastNameColumn: "Surname", clubColumn: "Club", temporarySuffix: true, handicaps: [{ column: "New Handicap", category: "GENERAL" }, { column: "New Womens Handicap", category: "WOMEN" }] },
  async run() {
    const base = "https://www.australianpolo.com.au";
    const page = await fetch(`${base}/Handicaps`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(30_000) });
    if (!page.ok) throw new Error(`HTTP ${page.status}`);
    const $ = cheerio.load(await page.text());
    const href = $("a[href$='.pdf']").map((_, a) => $(a).attr("href") ?? "").get().find((h) => /Handicaps-Alphabetical/i.test(h));
    if (!href) throw new Error("Link to the alphabetical handicap PDF not found; page layout may have changed.");
    const url = new URL(href, base).toString();
    const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`PDF HTTP ${res.status}`);
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await res.arrayBuffer()), useSystemFonts: true }).promise;
    type Cell = { s: string; c: number; y: number };
    let centers: number[] | null = null; // First Name, Surname, Club, State, cur, curW, new, newW
    let newHeader = "";
    const rows: string[][] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      const cells: Cell[] = (content.items as { str: string; transform: number[]; width: number }[])
        .filter((i) => i.str.trim()).map((i) => ({ s: i.str.trim(), c: i.transform[4] + i.width / 2, y: i.transform[5] }));
      if (n === 1) {
        const find = (t: string) => cells.find((c) => c.s === t)?.c;
        const hand = cells.filter((c) => c.s === "Handicap").sort((a, b) => a.c - b.c);
        const fn = find("First Name"), sn = find("Surname"), cl = find("Club"), st = find("State");
        if (fn === undefined || sn === undefined || cl === undefined || st === undefined || hand.length !== 4) throw new Error("PDF header not recognised; layout may have changed.");
        centers = [fn, sn, cl, st, ...hand.map((h) => h.c)];
        newHeader = cells.find((c) => Math.abs(c.c - hand[2].c) < 30 && /^[A-Za-z]{3,9} \d{4}$/.test(c.s))?.s ?? "";
      }
      if (!centers) throw new Error("header missing");
      const lines: Cell[][] = [];
      for (const c of [...cells].sort((a, b) => b.y - a.y)) {
        const l = lines.find((x) => Math.abs(x[0].y - c.y) < 3);
        if (l) l.push(c); else lines.push([c]);
      }
      for (const l of lines) {
        const row = Array<string>(8).fill("");
        for (const c of l) {
          let k = 0;
          centers.forEach((x, i) => { if (Math.abs(x - c.c) < Math.abs(centers![k] - c.c)) k = i; });
          row[k] = row[k] ? `${row[k]} ${c.s}` : c.s;
        }
        if (!row[0] || !row[1] || row[0] === "First Name" || !/\d|NR|CF/i.test(row.slice(4).join(""))) continue;
        rows.push([row[0], row[1], row[2], row[4], row[5], row[6], row[7]]);
      }
    }
    const m = /^([A-Za-z]{3})[A-Za-z]* (\d{4})$/.exec(newHeader);
    if (!m || !MONTHS[m[1].toLowerCase()]) throw new Error(`Could not read the month of the new handicap column ("${newHeader}").`);
    if (rows.length < 300) throw new Error(`Only ${rows.length} rows found; PDF layout may have changed.`);
    return {
      csv: toCsv(["First Name", "Surname", "Club", "Current Handicap", "Current Womens Handicap", "New Handicap", "New Womens Handicap"], rows),
      fileName: decodeURIComponent(url.split("/").pop() ?? "handicaps.pdf"), sourceUrl: url, players: rows.length,
      validFrom: `${m[2]}-${MONTHS[m[1].toLowerCase()]}-01`, note: `Column "${newHeader}" of the source PDF (the column before it is the previous list).`,
    };
  },
};

export const SCRAPERS: Scraper[] = [southAfrica, argentina, australia];
export const scraperFor = (fipName: string) => SCRAPERS.find((s) => s.fipName === fipName);
