import { readFile } from "node:fs/promises";
import path from "node:path";
import { getPlayerProfile } from "@/lib/queries";
import { CATEGORY_LABEL, displayName, formatHcp } from "@/lib/text";

const ORANGE = "#ff5800";
const INK = "#0f172a";

export async function cardFonts() {
  const dir = path.join(process.cwd(), "node_modules/@fontsource/roboto-slab/files");
  const [bold, regular] = await Promise.all([
    readFile(path.join(dir, "roboto-slab-latin-700-normal.woff")),
    readFile(path.join(dir, "roboto-slab-latin-400-normal.woff")),
  ]);
  return [
    { name: "Slab", data: bold, weight: 700 as const, style: "normal" as const },
    { name: "Slab", data: regular, weight: 400 as const, style: "normal" as const },
  ];
}

export async function feather(): Promise<string | null> {
  try { return `data:image/png;base64,${(await readFile(path.join(process.cwd(), "public/feathers.png"))).toString("base64")}`; } catch { return null; }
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

/** Teilbare Karte. rows = null: Vorschaubild ohne Werte (öffentlich). */
export function CardView({ name, rows, w, h, mark }: { name: string; rows: CardRow[]; w: number; h: number; mark: string | null }) {
  const withValues = rows.some((r) => r.hcp.length > 0);
  const portrait = h > w;
  const max = portrait ? 7 : 4;
  const shown = rows.slice(0, max);
  const more = rows.length - shown.length;
  const nameSize = name.length > 22 ? (portrait ? 64 : 56) : portrait ? 84 : 72;
  return (
    <div style={{ width: w, height: h, display: "flex", flexDirection: "column", background: "#fffaf5", fontFamily: "Slab", color: INK, padding: portrait ? 72 : 56, borderTop: `14px solid ${ORANGE}` }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>HandicAPP<span style={{ color: ORANGE }}>.</span></div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {mark && <img src={mark} width={portrait ? 96 : 76} height={portrait ? 96 : 76} alt="" />}
      </div>
      <div style={{ display: "flex", marginTop: portrait ? 56 : 28, fontSize: nameSize, fontWeight: 700, lineHeight: 1.05 }}>{name}</div>
      <div style={{ display: "flex", marginTop: 14, fontSize: 26, color: "#64748b" }}>
        {rows.length === 0 ? "No handicap on file" : `${rows.length} ${rows.length === 1 ? "country" : "countries"} · official lists`}
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: portrait ? 40 : 24, gap: portrait ? 16 : 12 }}>
        {withValues ? shown.map((r, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#fff", border: "2px solid #e2e8f0", borderRadius: 20, padding: portrait ? "20px 28px" : "14px 24px" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 38, fontWeight: 700 }}>{r.place}</div>
              <div style={{ display: "flex", fontSize: 22, color: "#94a3b8" }}>list {r.year}</div>
            </div>
            <div style={{ display: "flex", gap: 28 }}>
              {r.hcp.map((x, j) => (
                <div key={j} style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                  <div style={{ display: "flex", fontSize: 52, fontWeight: 700, color: ORANGE }}>{x.value}</div>
                  {x.label && <div style={{ display: "flex", fontSize: 20, color: "#64748b" }}>{x.label}</div>}
                </div>
              ))}
            </div>
          </div>
        )) : shown.length > 0 ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {shown.map((r, i) => <div key={i} style={{ display: "flex", fontSize: 34, fontWeight: 700, border: `3px solid ${ORANGE}`, borderRadius: 999, padding: "6px 24px" }}>{r.place}</div>)}
            {more > 0 && <div style={{ display: "flex", fontSize: 34, color: "#64748b", padding: "6px 8px" }}>+{more}</div>}
          </div>
        ) : null}
        {withValues && more > 0 && <div style={{ display: "flex", fontSize: 26, color: "#64748b" }}>+ {more} more {more === 1 ? "country" : "countries"} on HandicAPP</div>}
      </div>
      <div style={{ display: "flex", flexGrow: 1 }} />
      <div style={{ display: "flex", flexDirection: "column", fontSize: portrait ? 22 : 20, color: "#64748b" }}>
        <div style={{ display: "flex" }}>{withValues ? "Handicaps exactly as published by each national committee." : "Open the link to see every handicap by country."}</div>
        <div style={{ display: "flex", marginTop: 6, color: INK, fontWeight: 700 }}>by Standing Rock</div>
      </div>
    </div>
  );
}
