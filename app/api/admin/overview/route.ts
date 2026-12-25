import { isAdmin } from "@/lib/admin-auth";
import { getDirectory } from "@/lib/fip";
import { prisma } from "@/lib/prisma";
import { STAGES } from "@/lib/overview";

export const dynamic = "force-dynamic";

const httpUrl = (s: string) => /^https?:\/\/\S+$/i.test(s);
const email = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

/** Listen-Übersicht: Arbeitsstand, Links, Kontakt-E-Mail und nächsten Schritt eines Verbands speichern. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { fipName?: string; stage?: string; url?: string; fileLink?: string; contactEmail?: string; nextStep?: string } | null;
  if (!b?.fipName || !getDirectory().entries.some((e) => e.name === b.fipName)) return Response.json({ error: "Unknown association." }, { status: 400 });
  const noList = b.stage === "NO_LIST";
  if (!noList && !(STAGES as readonly string[]).includes(b.stage ?? "")) return Response.json({ error: "Invalid status." }, { status: 400 });
  const url = (b.url ?? "").trim(), fileLink = (b.fileLink ?? "").trim(), mail = (b.contactEmail ?? "").trim(), next = (b.nextStep ?? "").trim();
  if (url && !httpUrl(url)) return Response.json({ error: "The list link must start with http:// or https://." }, { status: 400 });
  if (fileLink && !httpUrl(fileLink)) return Response.json({ error: "The file link must start with http:// or https://." }, { status: 400 });
  if (mail && !email(mail)) return Response.json({ error: "The contact e-mail address looks invalid." }, { status: 400 });

  const existing = await prisma.source.findUnique({ where: { fipName: b.fipName }, select: { kind: true } });
  const data = {
    stage: noList ? ("NOT_STARTED" as const) : (b.stage as (typeof STAGES)[number]),
    url: url || null, fileLink: fileLink || null, contactEmail: mail || null, nextStep: next.slice(0, 300) || null,
    // "No list available" nutzt die bestehende Art NOT_PUBLISHED; ein anderer Stand hebt sie wieder auf.
    ...(noList ? { kind: "NOT_PUBLISHED" as const } : existing?.kind === "NOT_PUBLISHED" ? { kind: "UNKNOWN" as const } : {}),
  };
  await prisma.source.upsert({ where: { fipName: b.fipName }, create: { fipName: b.fipName, ...data }, update: data });
  return Response.json({ ok: true });
}
