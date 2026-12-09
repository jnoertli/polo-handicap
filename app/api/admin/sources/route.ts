import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { getDirectory } from "@/lib/fip";

export const dynamic = "force-dynamic";

const KINDS = ["UNKNOWN", "WEB_PAGE", "FILE_URL", "ON_REQUEST", "NOT_PUBLISHED"] as const;

/** Quelleneintrag eines FIP-Mitglieds speichern. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { fipName?: string; kind?: string; url?: string; note?: string; checked?: boolean; reviewed?: boolean } | null;
  if (!b?.fipName || !getDirectory().entries.some((e) => e.name === b.fipName)) return Response.json({ error: "Unknown association." }, { status: 400 });
  if (b.reviewed) {
    await prisma.source.update({ where: { fipName: b.fipName }, data: { changeDetectedAt: null } }).catch(() => null);
    return Response.json({ ok: true });
  }
  if (!b.kind || !(KINDS as readonly string[]).includes(b.kind)) return Response.json({ error: "Invalid type." }, { status: 400 });
  const url = b.url?.trim() || null;
  if (url && !/^https?:\/\//i.test(url)) return Response.json({ error: "The link must start with http:// or https://." }, { status: 400 });
  const data = { kind: b.kind as (typeof KINDS)[number], url, note: b.note?.trim().slice(0, 500) || null, ...(b.checked ? { lastCheckedAt: new Date() } : {}) };
  await prisma.source.upsert({ where: { fipName: b.fipName }, create: { fipName: b.fipName, ...data }, update: data });
  return Response.json({ ok: true });
}
