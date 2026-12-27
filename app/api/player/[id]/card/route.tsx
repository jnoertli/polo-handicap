import { ImageResponse } from "next/og";
import { cardData, CardView, cardFonts, feather } from "@/lib/card";
import { getUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Teilbare Karte MIT Werten (Hochformat für WhatsApp/Stories): nur für eingeloggte Nutzer. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getUser())) return Response.json({ error: "Please log in." }, { status: 401 });
  const id = Number((await params).id);
  const d = Number.isInteger(id) ? await cardData(id) : null;
  if (!d) return Response.json({ error: "Player not found." }, { status: 404 });
  const res = new ImageResponse(<CardView name={d.name} rows={d.rows} w={1080} h={1350} mark={await feather()} />, { width: 1080, height: 1350, fonts: await cardFonts() });
  res.headers.set("cache-control", "private, no-store");
  return res;
}
