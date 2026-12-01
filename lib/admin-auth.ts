import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "handicapp_admin";
const MAX_AGE = 60 * 60 * 8; // 8 Stunden

/** Admin ist nur aktiv, wenn ADMIN_PASSWORD gesetzt ist (mind. 12 Zeichen). */
export function adminEnabled(): boolean {
  return (process.env.ADMIN_PASSWORD ?? "").length >= 12;
}

function sign(payload: string): string {
  return createHmac("sha256", process.env.ADMIN_PASSWORD ?? "").update("handicapp-admin:" + payload).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function passwordOk(input: string): boolean {
  if (!adminEnabled()) return false;
  // Hash-Vergleich in konstanter Zeit, unabhängig von der Länge der Eingabe.
  const h = (s: string) => createHmac("sha256", "pw").update(s).digest("hex");
  return safeEqual(h(input), h(process.env.ADMIN_PASSWORD as string));
}

export async function setSession() {
  const exp = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  if (!adminEnabled()) return false;
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return false;
  const [exp, sig] = v.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp)) return false;
  if (Number(exp) < Date.now() / 1000) return false;
  return safeEqual(sig, sign(exp));
}
