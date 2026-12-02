/**
 * Liest die FIP-Mitgliederliste und schreibt data/fip-members.json.
 *   npx tsx scripts/fetch-fip-members.ts            # lädt https://www.fippolo.com/members
 *   npx tsx scripts/fetch-fip-members.ts <datei.html>  # liest eine gespeicherte Seite
 */
import { readFileSync, writeFileSync } from "node:fs";
import * as cheerio from "cheerio";
import { parseFipText } from "../lib/fip-parse";

const URL_ = "https://www.fippolo.com/members";
const BLOCK = new Set(["p", "div", "li", "h1", "h2", "h3", "h4", "h5", "h6", "br", "tr", "td", "section", "ul"]);

function htmlToText(html: string): string {
  const $ = cheerio.load(html);
  $("script,style,noscript").remove();
  const out: string[] = [];
  const walk = (node: any) => {
    if (node.type === "text") { const t = String(node.data).trim(); if (t) out.push(t + " "); return; }
    if (node.type !== "tag") return;
    if (BLOCK.has(node.name)) out.push("\n");
    if (node.name === "a" && node.attribs?.href && !node.attribs.href.startsWith("#")) out.push(`[${node.attribs.href}]`);
    for (const c of node.children ?? []) walk(c);
  };
  for (const n of $("body").toArray()) walk(n);
  return out.join("").replace(/\n\s*\n+/g, "\n");
}

async function main() {
  const file = process.argv[2];
  const html = file ? readFileSync(file, "utf8") : await (await fetch(URL_, { headers: { "User-Agent": "HandicAPP-directory/1.0" } })).text();
  const { statedCount, members, unparsed } = parseFipText(htmlToText(html));
  if (members.length === 0) throw new Error("Keine Mitglieder gefunden: Seitenaufbau geändert?");
  const out = {
    source: URL_,
    retrievedAt: new Date().toISOString().slice(0, 10),
    statedCount,
    parsedCount: members.length,
    members,
  };
  writeFileSync(new URL("../data/fip-members.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
  console.log(`Gespeichert: ${members.length} Mitglieder (Seite nennt ${statedCount ?? "?"}).`);
  const by = (k: "status") => members.reduce<Record<string, number>>((a, m) => ((a[m[k]] = (a[m[k]] ?? 0) + 1), a), {});
  console.log("Nach Status:", by("status"));
  if (statedCount !== members.length) console.warn(`ACHTUNG: Seite nennt ${statedCount}, gefunden ${members.length}.`);
  if (unparsed.length) console.warn("Nicht zugeordnete Zeilen:\n - " + unparsed.join("\n - "));
}
main().catch((e) => { console.error(e); process.exit(1); });
