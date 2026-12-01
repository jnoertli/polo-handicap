import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { COMMITTEE, parseAapWorkbook, saveAapList } from "@/lib/import-aap";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;

/** multipart: file (.xlsx), commit ("1" zum Speichern, sonst nur Vorschau) */
export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Please choose an .xlsx file." }, { status: 400 });
  if (!file.name.toLowerCase().endsWith(".xlsx")) return Response.json({ error: "Only .xlsx files are supported for now." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "File is larger than 5 MB." }, { status: 400 });

  try {
    const list = await parseAapWorkbook(await file.arrayBuffer());
    const summary = {
      committee: COMMITTEE.name,
      country: COMMITTEE.country,
      sourceFile: file.name,
      validFrom: list.validFrom,
      players: list.rows.length,
      handicaps: list.rows.reduce((n, r) => n + r.handicaps.length, 0),
      rows: list.rows.map((r) => ({
        name: r.fullName, nationality: r.nationality, club: r.club, validUntil: r.validUntil,
        enabled: r.enabled, handicaps: r.handicaps,
      })),
    };
    if (form?.get("commit") !== "1") return Response.json({ preview: summary });

    const saved = await saveAapList(prisma, list, file.name);
    return Response.json({ saved, preview: summary });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Import failed." }, { status: 422 });
  }
}
