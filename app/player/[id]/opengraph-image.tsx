import { ImageResponse } from "next/og";
import { cardData, CardView, cardFonts, feather } from "@/lib/card";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Player on HandicAPP";

/** Vorschaubild für Link-Vorschauen (WhatsApp, iMessage, LinkedIn …): öffentlich, daher OHNE Handicap-Werte. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const d = Number.isInteger(Number((await params).id)) ? await cardData(Number((await params).id)) : null;
  const rows = (d?.rows ?? []).map((r) => ({ ...r, hcp: [] }));
  return new ImageResponse(<CardView name={d?.name ?? "HandicAPP"} rows={rows} w={1200} h={630} mark={await feather()} />, { ...size, fonts: await cardFonts() });
}
