import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getDirectory } from "@/lib/fip";
import { readTable } from "@/lib/import/table";
import { submitPendingTable } from "@/lib/pending";
import { scraperFor, sha } from "@/lib/scrapers";

const MAX_BYTES = 25 * 1024 * 1024;
const TIMEOUT_MS = 20_000;

/** Nur öffentliche http(s)-Adressen abrufen (kein localhost / privates Netz). */
export function publicUrl(u: string): URL | null {
  try {
    const url = new URL(u);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const h = url.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(h) || h === "::1" || h.startsWith("[")) return null;
    return url;
  } catch { return null; }
}

/** Prüfsumme des Inhalts. HTML: Skripte, Styles und Kommentare werden ignoriert, damit Seiten-Rauschen keine Änderung vortäuscht. */
export function contentHash(body: Buffer, contentType: string): string {
  if (/html/i.test(contentType)) {
    const text = body.toString("utf8").replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, "").replace(/<input[^>]*type=["']hidden["'][^>]*>/gi, "").replace(/\s+/g, " ").trim();
    return createHash("sha256").update(text).digest("hex");
  }
  return createHash("sha256").update(body).digest("hex");
}

export type CheckResult = { fipName: string; status: "baseline" | "unchanged" | "changed" | "error"; detail?: string };

const EXT: Record<string, string> = {
  "text/csv": ".csv", "application/pdf": ".pdf",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
};

/**
 * Geänderte Datei unter festem Link: laden, mit der gespeicherten Spalten-Zuordnung des Komitees lesen und in den
 * Wartebereich legen. Importiert nichts. Gibt eine kurze Meldung zurück (Fehler brechen die Prüfung nicht ab).
 */
async function submitTable(fipName: string, name: string, sourceUrl: string, table: Awaited<ReturnType<typeof readTable>>, origin: string): Promise<string> {
  const code = getDirectory().entries.find((e) => e.name === fipName)?.countryCode;
  if (!code) return "changed, but the country is unknown";
  const committees = await prisma.committee.findMany({ where: { countryCode: code } });
  const usable = committees.filter((c) => c.importMapping);
  if (usable.length !== 1) return usable.length ? "changed, but several committees match; submit manually" : "changed, but no committee with a saved column mapping exists yet";
  const validFrom = table.standDate ?? new Date().toISOString().slice(0, 10);
  const r = await submitPendingTable({
    committeeId: usable[0].id, validFrom, sourceFile: name, sourceUrl, origin, table,
    note: table.standDate ? null : "Valid-from date is the download date; please confirm before approving.",
  });
  return `changed, new list waiting in Pending updates (${r.players} players)`;
}

/** Quellen mit Abruf-Parser: Liste abrufen, Prüfsumme vergleichen, bei Änderung in den Wartebereich. Erster Lauf speichert nur den Ausgangsstand. */
async function runScraper(s: { id: number; fipName: string; dataHash: string | null }): Promise<CheckResult | null> {
  const sc = scraperFor(s.fipName);
  if (!sc) return null;
  try {
    const r = await sc.run();
    const hash = sha(r.csv);
    if (!s.dataHash) { await prisma.source.update({ where: { id: s.id }, data: { dataHash: hash } }); return { fipName: s.fipName, status: "baseline", detail: `scraped ${r.players} players` }; }
    if (hash === s.dataHash) return { fipName: s.fipName, status: "unchanged", detail: `scraped ${r.players} players` };
    const table = await readTable(Buffer.from(r.csv, "utf8"), "list.csv");
    const detail = await submitTable(s.fipName, r.fileName, r.sourceUrl, table, "scraper");
    await prisma.source.update({ where: { id: s.id }, data: { dataHash: hash, changeDetectedAt: new Date() } });
    return { fipName: s.fipName, status: "changed", detail };
  } catch (e) {
    return { fipName: s.fipName, status: "error", detail: `scraper: ${e instanceof Error ? e.message : "failed"}` };
  }
}

export async function autoSubmit(fipName: string, url: URL, buf: Buffer, contentType: string): Promise<string> {
  try {
    let name = decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() ?? "list");
    if (!/\.(xlsx|csv|pdf|docx)$/i.test(name)) {
      const ext = EXT[contentType.split(";")[0].trim().toLowerCase()];
      if (!ext) return "changed, but the file type is not supported for automatic reading";
      name += ext;
    }
    const code = getDirectory().entries.find((e) => e.name === fipName)?.countryCode;
    if (!code) return "changed, but the country is unknown";
    const committees = await prisma.committee.findMany({ where: { countryCode: code } });
    const usable = committees.filter((c) => c.importMapping);
    if (usable.length !== 1) return usable.length ? "changed, but several committees match; submit manually" : "changed, but no committee with a saved column mapping exists yet";
    const table = await readTable(buf, name);
    const validFrom = table.standDate ?? new Date().toISOString().slice(0, 10);
    const r = await submitPendingTable({
      committeeId: usable[0].id, validFrom, sourceFile: name, sourceUrl: url.toString(), origin: "auto-check", table,
      note: table.standDate ? null : "Valid-from date is the download date; please confirm before approving.",
    });
    return `changed, new list waiting in Pending updates (${r.players} players)`;
  } catch (e) {
    return `changed, automatic reading failed: ${e instanceof Error ? e.message : "error"}`;
  }
}

/** Prüft alle Quellen mit Link (Art „Web page“ oder „File“). Importiert nichts, markiert nur Änderungen. */
export async function runSourceChecks(): Promise<CheckResult[]> {
  const sources = await prisma.source.findMany({ where: { kind: { in: ["WEB_PAGE", "FILE_URL"] }, url: { not: null } }, orderBy: { fipName: "asc" } });
  const out: CheckResult[] = [];
  for (const s of sources) {
    const now = new Date();
    const url = publicUrl(s.url as string);
    let result: CheckResult;
    let hash: string | null = null;
    if (!url) result = { fipName: s.fipName, status: "error", detail: "Link is not a public http(s) address." };
    else {
      try {
        const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": "HandicAPP-source-check (weekly change detection)" } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const len = Number(res.headers.get("content-length") ?? 0);
        if (len > MAX_BYTES) throw new Error("File is larger than 25 MB.");
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > MAX_BYTES) throw new Error("File is larger than 25 MB.");
        const ctype = res.headers.get("content-type") ?? "";
        hash = contentHash(buf, ctype);
        result = { fipName: s.fipName, status: !s.contentHash ? "baseline" : hash === s.contentHash ? "unchanged" : "changed" };
        if (result.status === "changed" && s.kind === "FILE_URL") result.detail = await autoSubmit(s.fipName, url, buf, ctype);
      } catch (e) {
        result = { fipName: s.fipName, status: "error", detail: e instanceof Error ? e.message : "Request failed." };
      }
    }
    await prisma.source.update({
      where: { id: s.id },
      data: {
        autoCheckedAt: now,
        autoStatus: result.status === "error" ? `error: ${result.detail}`.slice(0, 200) : result.detail ? `${result.status}: ${result.detail}`.slice(0, 200) : result.status,
        ...(hash ? { contentHash: hash } : {}),
        ...(result.status === "changed" ? { changeDetectedAt: now } : {}),
      },
    });
    out.push(result);
    if (s.kind === "WEB_PAGE") {
      const sr = await runScraper(s);
      if (sr) {
        out.push(sr);
        await prisma.source.update({ where: { id: s.id }, data: { autoStatus: `${result.status === "error" ? "page error; " : ""}data ${sr.status}${sr.detail ? `: ${sr.detail}` : ""}`.slice(0, 200) } });
      }
    }
    await new Promise((r) => setTimeout(r, 1000)); // höflich: höchstens ein Abruf pro Sekunde
  }
  return out;
}
