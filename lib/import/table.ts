import ExcelJS from "exceljs";
import { parse as parseCsv } from "csv-parse/sync";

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
  throw new Error("Only .xlsx and .csv files are supported for now.");
}

export async function readTable(data: Buffer, filename: string): Promise<Table> {
  const grid = await readGrid(data, filename);
  // Kopfzeile: erste Zeile (unter den ersten 15) mit mindestens 3 gefüllten Zellen
  const headerIdx = grid.slice(0, 15).findIndex((r) => r.filter((c) => c && c.trim() !== "").length >= 3);
  if (headerIdx < 0) throw new Error("No header row found (a row with at least 3 column titles).");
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
