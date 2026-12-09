import { isAdmin } from "@/lib/admin-auth";
import { runSourceChecks } from "@/lib/check-sources";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/** Alle Quellen sofort prüfen (Knopf im Admin). */
export async function POST() {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const results = await runSourceChecks();
  return Response.json({ results });
}
