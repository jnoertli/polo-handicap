/**
 * Scout: durchsucht die Websites der FIP-Mitglieder nach Handicap-Listen (Webseiten oder Dateien).
 * Nur Lesen, keine Datenbank. Ergebnis: JSON-Bericht (Pfad als 2. Argument), den man prüft, bevor Quellen eingetragen werden.
 * Aufruf: npx tsx scripts/scout.ts [Länderfilter|all] [bericht.json]
 * Höflich: 1 Abruf/s, robots.txt wird beachtet, nur öffentliche Seiten, nie Anmeldung.
 */
import { writeFileSync } from "node:fs";
import * as cheerio from "cheerio";
import { getDirectory } from "../lib/fip";
import { publicUrl } from "../lib/check-sources";

const UA = "HandicAPP-scout (public handicap list discovery)";
const KEY = /handicap|hcp|h'cap|ranking|rating|player.?list|players|jugadores|listado|classement|handicaps|spieler|joueurs|giocatori|goal/i;
const FILE = /\.(xlsx?|csv|pdf|docx?)(\?|#|$)/i;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(u: URL): Promise<{ type: string; body: string } | null> {
  await sleep(1000);
  try {
    const res = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(20_000), headers: { "user-agent": UA } });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!/html|xml|text/i.test(type)) return { type, body: "" };
    return { type, body: (await res.text()).slice(0, 2_000_000) };
  } catch { return null; }
}

async function robotsAllows(origin: URL, path: string): Promise<boolean> {
  const r = await get(new URL("/robots.txt", origin));
  if (!r?.body) return true;
  let applies = false;
  for (const line of r.body.split(/\r?\n/)) {
    const m = /^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i.exec(line.replace(/#.*/, ""));
    if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === "user-agent") applies = m[2] === "*";
    else if (applies && k === "disallow" && m[2] && path.startsWith(m[2])) return false;
  }
  return true;
}

type Link = { url: string; text: string };
function links(html: string, base: URL): Link[] {
  const $ = cheerio.load(html);
  const out: Link[] = [];
  $("a[href]").each((_, a) => {
    try {
      const u = new URL($(a).attr("href")!, base);
      if (!/^https?:$/.test(u.protocol)) return;
      u.hash = "";
      out.push({ url: u.toString(), text: $(a).text().replace(/\s+/g, " ").trim().slice(0, 100) });
    } catch { /* ignorieren */ }
  });
  return out;
}

const keepAlive = setInterval(() => {}, 1000);
(async () => {
  const filter = (process.argv[2] ?? "all").toLowerCase();
  const outPath = process.argv[3];
  const entries = getDirectory().entries.filter((e) => e.website && (filter === "all" || e.country.toLowerCase().includes(filter) || e.name.toLowerCase().includes(filter)));
  const report: unknown[] = [];
  for (const e of entries) {
    const home = publicUrl(e.website!);
    const item: Record<string, unknown> = { name: e.name, country: e.country, website: e.website, files: [], pages: [], notes: [] };
    report.push(item);
    if (!home) { (item.notes as string[]).push("website is not a public address"); continue; }
    if (!(await robotsAllows(home, home.pathname || "/"))) { (item.notes as string[]).push("robots.txt disallows"); continue; }
    const page = await get(home);
    if (!page) { (item.notes as string[]).push("website not reachable"); continue; }
    const seen = new Set<string>([home.toString()]);
    const files: Link[] = [];
    const cands: Link[] = [];
    const scan = (ls: Link[]) => {
      for (const l of ls) {
        if (seen.has(l.url)) continue;
        const hit = KEY.test(l.text) || KEY.test(new URL(l.url).pathname);
        if (FILE.test(l.url)) { if (hit) { seen.add(l.url); files.push(l); } }
        else if (hit && new URL(l.url).host === home.host) { seen.add(l.url); cands.push(l); }
      }
    };
    scan(links(page.body, home));
    for (const c of cands.slice(0, 4)) {
      const u = new URL(c.url);
      if (!(await robotsAllows(u, u.pathname))) continue;
      const p = await get(u);
      if (!p) continue;
      const before = files.length;
      scan(links(p.body, u));
      const rows = (p.body.match(/<tr[\s>]/gi) ?? []).length;
      (item.pages as unknown[]).push({ ...c, tableRows: rows, newFiles: files.length - before });
    }
    item.files = files.slice(0, 10);
    if (!files.length && !(item.pages as unknown[]).length) (item.notes as string[]).push("no handicap page or file found on the first level");
    console.log(`${e.country}: ${files.length} files, ${(item.pages as unknown[]).length} pages`);
  }
  if (outPath) writeFileSync(outPath, JSON.stringify(report, null, 1));
  else console.log(JSON.stringify(report, null, 1));
  clearInterval(keepAlive);
})();
