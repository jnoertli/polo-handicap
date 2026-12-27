import ExcelJS from "exceljs";
import { parse as parseCsv } from "csv-parse/sync";
import * as cheerio from "cheerio";

export type Table = {
  headers: string[];
  /** Datenzeilen als Text, gleiche Länge wie headers. */
  rows: string[][];
  /** Zeilennummer in der Datei (1-basiert) je Datenzeile, für Fehlermeldungen. */
  lines: number[];
  /** "Stand: TT.MM.JJJJ" irgendwo in der Datei (Vorschlag für Gültig ab). */
  standDate: string | null;
};

function xlsxCellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    return `${String(v.getUTCDate()).padStart(2, "0")}.${String(v.getUTCMonth() + 1).padStart(2, "0")}.${v.getUTCFullYear()}`;
  }
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("").trim();
    if ("result" in v) return xlsxCellText(v.result as ExcelJS.CellValue);
    if ("text" in v) return String(v.text).trim();
    return "";
  }
  return String(v).trim();
}

function detectDelimiter(text: string): string {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = [";", ",", "\t"].map((d) => [d, first.split(d).length - 1] as const);
  return counts.sort((a, b) => b[1] - a[1])[0][0];
}

async function readGrid(data: Buffer, filename: string): Promise<string[][]> {
  if (/\.xlsx$/i.test(filename)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(data as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    if (!ws) throw new Error("The file has no worksheet.");
    const grid: string[][] = [];
    ws.eachRow({ includeEmpty: true }, (row, n) => {
      const cells: string[] = [];
      for (let c = 1; c <= ws.columnCount; c++) cells.push(xlsxCellText(row.getCell(c).value));
      grid[n - 1] = cells;
    });
    return Array.from(grid, (r) => r ?? []);
  }
  if (/\.csv$/i.test(filename)) {
    const text = data.toString("utf8").replace(/^﻿/, "");
    return parseCsv(text, { delimiter: detectDelimiter(text), relax_column_count: true, skip_empty_lines: false, trim: true }) as string[][];
  }
  if (/\.pdf$/i.test(filename)) return readPdfGrid(data);
  if (/\.docx$/i.test(filename)) return readDocxGrid(data);
  throw new Error("Supported formats: .xlsx, .csv, .pdf, .docx.");
}

export async function readTable(data: Buffer, filename: string): Promise<Table> {
  const grid = await readGrid(data, filename);
  // Kopfzeile: erste Zeile (unter den ersten 15) mit mindestens 3 gefüllten Zellen
  const filled = (r: string[]) => r.filter((c) => c && c.trim() !== "").length;
  let headerIdx = grid.slice(0, 15).findIndex((r) => filled(r) >= 3);
  if (headerIdx < 0) headerIdx = grid.slice(0, 15).findIndex((r) => filled(r) >= 2); // Listen mit nur Name + Handicap
  if (headerIdx < 0) throw new Error("No header row found (a row with at least 2 column titles).");
  const width = Math.max(...grid.map((r) => r.length));
  const headers = Array.from({ length: width }, (_, i) => (grid[headerIdx][i] ?? "").trim());
  const seen = new Map<string, number>();
  const unique = headers.map((h, i) => {
    const base = h || `(column ${i + 1})`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base} (${n})`;
  });

  let standDate: string | null = null;
  for (const r of grid) {
    for (const c of r) {
      const m = /Stand:\s*(\d{2})\.(\d{2})\.(\d{4})/i.exec(c ?? "");
      if (m) standDate = `${m[3]}-${m[2]}-${m[1]}`;
    }
  }

  const rows: string[][] = [];
  const lines: number[] = [];
  grid.slice(headerIdx + 1).forEach((r, i) => {
    const cells = Array.from({ length: width }, (_, k) => (r[k] ?? "").toString().trim());
    if (cells.every((c) => c === "")) return;
    rows.push(cells);
    lines.push(headerIdx + 2 + i);
  });
  return { headers: unique, rows, lines, standDate };
}

// ---------- PDF ----------

type Item = { x: number; y: number; w: number; str: string };

/**
 * PDF → Raster. Texte werden nach Zeile (y) gruppiert, Lücken trennen Zellen,
 * die Spalten ergeben sich aus den x-Positionen der Kopfzeile. Das ist eine Näherung:
 * der Assistent zeigt das Ergebnis vor dem Speichern als Tabelle zur Kontrolle.
 */
async function readPdfGrid(data: Buffer): Promise<string[][]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(data), useSystemFonts: true }).promise;
  const lines: { cells: { x: number; end: number; text: string }[] }[] = [];

  for (let pn = 1; pn <= doc.numPages; pn++) {
    const page = await doc.getPage(pn);
    const content = await page.getTextContent();
    const items: Item[] = [];
    for (const it of content.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      items.push({ x: it.transform[4], y: it.transform[5], w: it.width, str: it.str });
    }
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows: Item[][] = [];
    for (const it of items) {
      const last = rows[rows.length - 1];
      if (last && Math.abs(last[0].y - it.y) <= 3) last.push(it);
      else rows.push([it]);
    }
    for (const r of rows) {
      r.sort((a, b) => a.x - b.x);
      lines.push({ cells: r.map((it) => ({ x: it.x, end: it.x + it.w, text: it.str })) });
    }
  }

  const head = lines.findIndex((l) => l.cells.length >= 3);
  // Texte können aus mehreren Teilen bestehen; Spalten werden unten aus den linken Kanten bestimmt.
  if (head < 0) throw new Error("No table found in the PDF (no line with at least 3 columns).");
  const body = lines.slice(head + 1);

  // Spalten aus den linken Kanten der Zellen in den Datenzeilen: häufige x-Positionen sind Spaltenanfänge.
  const xs = body.flatMap((l) => l.cells.map((c) => c.x)).sort((a, b) => a - b);
  const clusters: { x: number; n: number }[] = [];
  for (const x of xs) {
    const c = clusters[clusters.length - 1];
    if (c && x - c.x <= 6) c.n++;
    else clusters.push({ x, n: 1 });
  }
  const minN = Math.max(2, Math.floor(body.length * 0.05));
  const starts = clusters.filter((c) => c.n >= minN).map((c) => c.x);
  if (starts.length < 2) throw new Error("Could not detect table columns in the PDF.");

  const colOf = (x: number) => {
    let k = 0;
    starts.forEach((s, i) => { if (s <= x + 3) k = i; });
    return k;
  };
  const row0 = Array<string>(starts.length).fill("");
  for (const c of lines[head].cells) {
    // Kopfzeilen sind oft anders ausgerichtet als die Daten: nächste Spalte zur Zellenmitte
    const mid = (c.x + c.end) / 2;
    let k = 0;
    starts.forEach((s, i) => { if (Math.abs(s - mid) < Math.abs(starts[k] - mid)) k = i; });
    row0[k] = row0[k] ? row0[k] + " " + c.text : c.text;
  }
  const grid: string[][] = [row0];
  for (const l of body) {
    const row = Array<string>(starts.length).fill("");
    const prevEnd = Array<number>(starts.length).fill(0);
    let prev = -Infinity;
    for (const c of l.cells) {
      let k = colOf(c.x);
      // Zentrierte Spalten beginnen etwas vor dem typischen Spaltenanfang: bei deutlicher Lücke zur nächsten Spalte zählen
      if (c.x - prev > 8 || c.x - prev < 0.5) {
        const near = starts.reduce((b, st, i) => (Math.abs(st - c.x) < Math.abs(starts[b] - c.x) ? i : b), 0);
        if (near > k && c.x >= starts[near] - 12) k = near;
      }
      prev = c.end;
      row[k] = row[k] ? row[k] + (c.x - prevEnd[k] > 1 ? " " : "") + c.text : c.text;
      prevEnd[k] = c.end;
    }
    if (row.join("|") === row0.join("|")) continue; // Kopfzeile auf Folgeseiten
    grid.push(row);
  }
  return grid;
}

// ---------- Word ----------

async function readDocxGrid(data: Buffer): Promise<string[][]> {
  const mammoth = await import("mammoth");
  const { value: html } = await mammoth.convertToHtml({ buffer: data });
  const $ = cheerio.load(html);
  const tables = $("table").toArray();
  if (!tables.length) throw new Error("No table found in the Word document.");
  // größte Tabelle nehmen
  const best = tables.sort((a, b) => $(b).find("tr").length - $(a).find("tr").length)[0];
  return $(best).find("tr").toArray().map((tr) => $(tr).children("td,th").toArray().map((td) => $(td).text().replace(/\s+/g, " ").trim()));
}
