import { createHash } from "node:crypto";
import * as cheerio from "cheerio";
import type { Mapping } from "@/lib/import/engine";

/**
 * Abruf-Parser für Webseiten mit öffentlicher Spielerliste. Sie liefern eine CSV mit genau den Spaltennamen, die beim
 * ersten Import über /admin als Spalten-Zuordnung gespeichert wurden (siehe CLAUDE.md). Nur lesen, nie schreiben.
 */
export type Scraped = { csv: string; fileName: string; sourceUrl: string; players: number };
export type CommitteeDefaults = { country: string; countryCode: string; abbreviation: string; name: string; website: string };
export type Scraper = { fipName: string; committee: CommitteeDefaults; mapping: Mapping; run: () => Promise<Scraped> };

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
    nameMode: "full", nameColumn: "Name", clubColumn: "Club", nationalityColumn: "Nationality", birthColumn: "Birth year", validUntilColumn: "Valid until", enabledColumn: "Eligible",
    handicaps: [{ column: "HCP General", category: "GENERAL" }, { column: "HCP Femenino", category: "WOMEN" }, { column: "HCP Amateur", category: "AMATEUR" }, { column: "HCP Juvenil", category: "YOUTH" }],
  },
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
      rows.push([p.nombre, p.nombre_pais, p.fec_nacimiento?.slice(0, 4) ?? "", p.nombre_club, h("General"), h("Femenino"), h("Amateur"), h("Juvenil"), p.fec_hasta, p.habilitado ? "Yes" : "No"]);
    }
    rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    if (rows.length < 1000) throw new Error(`Only ${rows.length} players found; source layout may have changed.`);
    return { csv: toCsv(["Name", "Nationality", "Birth year", "Club", "HCP General", "HCP Femenino", "HCP Amateur", "HCP Juvenil", "Valid until", "Eligible"], rows), fileName: "AAP_jugadores.csv", sourceUrl: `${base}/jugadores`, players: rows.length };
  },
};

export const SCRAPERS: Scraper[] = [southAfrica, argentina];
export const scraperFor = (fipName: string) => SCRAPERS.find((s) => s.fipName === fipName);
