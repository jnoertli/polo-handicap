import { readFile } from "node:fs/promises";
import path from "node:path";
import { getPlayerProfile } from "@/lib/queries";
import { CATEGORY_LABEL, displayName, formatHcp } from "@/lib/text";

const ORANGE = "#ff5800";
const BLACK = "#000000";
const LOGO_RATIO = 99 / 131.5; // Höhe / Breite der Logo-Datei

/**
 * Standing-Rock-CI (Corporate Design Manual): Farben nur Orange #ff5800 (Pantone 021), Schwarz und Weiss; Logo unverändert (offizielle Vektordatei
 * public/standing-rock-logo.svg, positiv 2-farbig mit „POLO TEAM“) auf Weiss, Schutzraum = halbe Logohöhe. Schriften laut Manual: Adelle Bold (Headline,
 * Versalien) und Buenos Aires (Semibold Versalien = kleine Titel, Book = Text). Beide sind lizenzpflichtig und nicht eingebunden; bis zur Lizenz
 * stehen die freien Ersatzschriften Roboto Slab (für Adelle) und Jost (für Buenos Aires, laut Manual an Futura/Avenir angelehnt).
 */
export async function cardFonts() {
  const slab = path.join(process.cwd(), "node_modules/@fontsource/roboto-slab/files");
  const jost = path.join(process.cwd(), "node_modules/@fontsource/jost/files");
  const [headline, semibold, book] = await Promise.all([
    readFile(path.join(slab, "roboto-slab-latin-700-normal.woff")),
    readFile(path.join(jost, "jost-latin-600-normal.woff")),
    readFile(path.join(jost, "jost-latin-400-normal.woff")),
  ]);
  return [
    { name: "Headline", data: headline, weight: 700 as const, style: "normal" as const },
    { name: "Title", data: semibold, weight: 600 as const, style: "normal" as const },
    { name: "Text", data: book, weight: 400 as const, style: "normal" as const },
  ];
}

/** Offizielles Logo (unverändert) als Data-URI. */
export async function logo(): Promise<string | null> {
  try { return `data:image/svg+xml;base64,${(await readFile(path.join(process.cwd(), "public/standing-rock-logo.svg"))).toString("base64")}`; } catch { return null; }
}

export type CardRow = { place: string; hcp: { label: string; value: string }[]; year: string };
export async function cardData(id: number) {
  const profile = await getPlayerProfile(id);
  if (!profile) return null;
  const rows: CardRow[] = profile.cards.map((c) => ({
    place: c.committee.abbreviation || c.committee.country,
    hcp: c.values.map((v) => ({ label: CATEGORY_LABEL[v.category] ?? "", value: formatHcp(v.value, v.status) + (v.temporary ? " T" : "") })),
    year: String(c.validFrom.getUTCFullYear()),
  }));
  return { name: displayName(profile.player.fullName), rows };
}

/** Teilbare Karte. rows ohne Werte: Vorschaubild ohne Handicaps (öffentlich). */
export function CardView({ name, rows, w, h, mark }: { name: string; rows: CardRow[]; w: number; h: number; mark: string | null }) {
  const withValues = rows.some((r) => r.hcp.length > 0);
  const portrait = h > w;
  const pad = portrait ? 72 : 56;
  const logoW = portrait ? 250 : 210;
  const logoH = Math.round(logoW * LOGO_RATIO);
  const max = portrait ? 6 : 4;
  const shown = rows.slice(0, max);
  const more = rows.length - shown.length;
  const upper = name.toUpperCase();
  const nameSize = upper.length > 26 ? (portrait ? 58 : 48) : upper.length > 18 ? (portrait ? 72 : 60) : portrait ? 88 : 72;
  const small = { display: "flex", fontFamily: "Title", fontWeight: 600, letterSpacing: 3, textTransform: "uppercase" as const };
  return (
    <div style={{ width: w, height: h, display: "flex", flexDirection: "column", background: "#fff", color: BLACK, padding: pad, fontFamily: "Text" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column", paddingTop: 8 }}>
          <div style={{ ...small, fontSize: 24, color: ORANGE }}>{withValues ? "Official handicaps" : "Polo handicaps"}</div>
          <div style={{ display: "flex", fontFamily: "Headline", fontWeight: 700, fontSize: 40, marginTop: 6, }}>HandicAPP</div>
        </div>
        {/* Schutzraum um das Logo = halbe Logohöhe */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {mark && <img src={mark} width={logoW} height={logoH} alt="Standing Rock" />}
      </div>
      <div style={{ display: "flex", marginTop: portrait ? 64 + Math.round(logoH / 2) - 40 : 24, fontFamily: "Headline", fontWeight: 700, fontSize: nameSize, lineHeight: 1.05, textTransform: "uppercase" }}>{upper}</div>
      <div style={{ ...small, marginTop: 18, fontSize: 24, color: BLACK }}>
        {rows.length === 0 ? "No handicap on file" : `${rows.length} ${rows.length === 1 ? "country" : "countries"}`}
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: portrait ? 36 : 22, borderTop: `3px solid ${BLACK}` }}>
        {withValues ? shown.map((r, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: portrait ? "22px 0" : "14px 0", borderBottom: `1px solid ${BLACK}` }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ ...small, fontSize: 38 }}>{r.place}</div>
              <div style={{ ...small, fontSize: 20, color: ORANGE, marginTop: 4 }}>List {r.year}</div>
            </div>
            <div style={{ display: "flex", gap: 32 }}>
              {r.hcp.map((x, j) => (
                <div key={j} style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                  <div style={{ display: "flex", fontFamily: "Headline", fontWeight: 700, fontSize: 56, color: ORANGE }}>{x.value}</div>
                  {x.label && <div style={{ ...small, fontSize: 18, letterSpacing: 2 }}>{x.label}</div>}
                </div>
              ))}
            </div>
          </div>
        )) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, paddingTop: 22 }}>
            {shown.map((r, i) => <div key={i} style={{ ...small, fontSize: 32, border: `3px solid ${ORANGE}`, padding: "6px 22px" }}>{r.place}</div>)}
            {more > 0 && <div style={{ ...small, fontSize: 32, padding: "6px 8px" }}>+{more}</div>}
          </div>
        )}
        {withValues && more > 0 && <div style={{ ...small, fontSize: 22, paddingTop: 18 }}>+ {more} more {more === 1 ? "country" : "countries"} on HandicAPP</div>}
      </div>
      <div style={{ display: "flex", flexGrow: 1 }} />
      <div style={{ display: "flex", fontSize: portrait ? 24 : 22 }}>
        {withValues ? "Handicaps exactly as published by each national committee." : "Open the link to see every handicap by country."}
      </div>
    </div>
  );
}
