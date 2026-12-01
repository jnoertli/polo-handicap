import { searchPlayers } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  try {
    return Response.json({ hits: await searchPlayers(q) });
  } catch {
    return Response.json({ error: "search_failed" }, { status: 500 });
  }
}
