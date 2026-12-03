import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { readTable } from "@/lib/import/table";
import { buildRows, guessMapping, planMatches, saveList, validateMapping, type CommitteeInput, type Mapping } from "@/lib/import/engine";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;

type Config = {
  step: "parse" | "preview" | "commit";
  committee?: ({ id: number } | { country: string; countryCode: string; abbreviation: string; name: string; website?: string }) | null;
  validFrom?: string;
  note?: string;
  mapping?: Mapping;
};

/** multipart: file (.xlsx/.csv), config (JSON). Schritte: parse → preview → commit. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  let cfg: Config;
  try { cfg = JSON.parse(String(form?.get("config") ?? "{}")); } catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }
  if (!(file instanceof File)) return Response.json({ error: "Please choose a file." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "File is larger than 5 MB." }, { status: 400 });

  try {
    const table = await readTable(Buffer.from(await file.arrayBuffer()), file.name);

    if (cfg.step === "parse") {
      const committees = await prisma.committee.findMany({ orderBy: [{ country: "asc" }, { name: "asc" }] });
      return Response.json({
        sourceFile: file.name,
        headers: table.headers,
        sample: table.rows.slice(0, /\.(pdf|docx)$/i.test(file.name) ? 500 : 5),
        fromDocument: /\.(pdf|docx)$/i.test(file.name),
        rowCount: table.rows.length,
        standDate: table.standDate,
        guessed: guessMapping(table.headers),
        committees: committees.map((c) => ({
          id: c.id, country: c.country, countryCode: c.countryCode, abbreviation: c.abbreviation, name: c.name,
          mapping: (c.importMapping as Mapping | null) ?? null,
        })),
      });
    }

    const mapping = cfg.mapping;
    if (!mapping) return Response.json({ error: "Column mapping is missing." }, { status: 400 });
    const errs = validateMapping(mapping, table.headers);
    if (errs.length) return Response.json({ error: errs.join(" ") }, { status: 422 });
    const built = buildRows(table, mapping);
    if (!built.rows.length) return Response.json({ error: "No importable rows. Check the column mapping.", skipped: built.skipped }, { status: 422 });

    if (cfg.step === "preview") {
      const committeeId = cfg.committee && "id" in cfg.committee ? cfg.committee.id : null;
      const plan = await planMatches(prisma, committeeId, built.rows);
      return Response.json({
        players: built.rows.length,
        handicaps: built.rows.reduce((n, r) => n + r.handicaps.length, 0),
        skipped: built.skipped,
        notes: built.notes,
        plan,
        rows: built.rows.map((r) => ({ line: r.line, name: r.fullName, nationality: r.nationality, birthYear: r.birthYear, club: r.club, handicaps: r.handicaps })),
      });
    }

    // commit
    const c = cfg.committee;
    if (!c) return Response.json({ error: "Choose or create a committee." }, { status: 400 });
    if (!cfg.validFrom || !/^\d{4}-\d{2}-\d{2}$/.test(cfg.validFrom)) return Response.json({ error: "Enter the date the list is valid from." }, { status: 400 });
    let committee: CommitteeInput;
    if ("id" in c) committee = { id: c.id };
    else {
      const code = c.countryCode.trim().toUpperCase();
      if (!/^[A-Z]{2}$/.test(code) || !c.country.trim() || !c.name.trim()) return Response.json({ error: "Country, ISO code (2 letters) and committee name are required." }, { status: 400 });
      committee = { country: c.country.trim(), countryCode: code, abbreviation: c.abbreviation.trim(), name: c.name.trim(), website: c.website?.trim() || null };
    }
    const saved = await saveList(prisma, { committee, validFrom: cfg.validFrom, sourceFile: file.name, note: cfg.note, mapping, rows: built.rows });
    return Response.json({ saved });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Import failed." }, { status: 422 });
  }
}
