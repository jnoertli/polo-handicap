import { searchPlayers } from "@/lib/queries";
import { getUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  try {
    const reveal = !!(await getUser());
    return Response.json({ hits: await searchPlayers(q, 8, reveal), locked: !reveal });
  } catch {
    return Response.json({ error: "search_failed" }, { status: 500 });
  }
}
