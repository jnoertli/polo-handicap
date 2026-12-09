import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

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
        hash = contentHash(buf, res.headers.get("content-type") ?? "");
        result = { fipName: s.fipName, status: !s.contentHash ? "baseline" : hash === s.contentHash ? "unchanged" : "changed" };
      } catch (e) {
        result = { fipName: s.fipName, status: "error", detail: e instanceof Error ? e.message : "Request failed." };
      }
    }
    await prisma.source.update({
      where: { id: s.id },
      data: {
        autoCheckedAt: now,
        autoStatus: result.status === "error" ? `error: ${result.detail}`.slice(0, 200) : result.status,
        ...(hash ? { contentHash: hash } : {}),
        ...(result.status === "changed" ? { changeDetectedAt: now } : {}),
      },
    });
    out.push(result);
    await new Promise((r) => setTimeout(r, 1000)); // höflich: höchstens ein Abruf pro Sekunde
  }
  return out;
}
