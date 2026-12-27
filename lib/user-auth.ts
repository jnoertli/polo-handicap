import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const COOKIE = "handicapp_user";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 Tage

/** Geheimnis für die Sitzungs-Cookies: AUTH_SECRET, ersatzweise ADMIN_PASSWORD (mind. 12 Zeichen). */
function secret(): string | null {
  const s = process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || "";
  return s.length >= 12 ? s : null;
}
export const userAuthEnabled = () => secret() !== null;

const sign = (payload: string) => createHmac("sha256", secret() ?? "").update("handicapp-user:" + payload).digest("hex");
/** Signiertes Token für Links ohne Login (z. B. Abmelden von Mails). */
export const signToken = (purpose: string, id: number) => `${id}.${createHmac("sha256", secret() ?? "").update(`handicapp-${purpose}:${id}`).digest("hex")}`;
export function verifyToken(purpose: string, token: string): number | null {
  const id = Number(token.split(".")[0]);
  return Number.isInteger(id) && id > 0 && secret() !== null && safeEqual(token, signToken(purpose, id)) ? id : null;
}
function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scrypt(pw, salt, 64)).toString("hex")}`;
}

const DUMMY = "00000000000000000000000000000000:" + "00".repeat(64);
export async function verifyPassword(pw: string, stored: string | null): Promise<boolean> {
  const [salt, hash] = (stored ?? DUMMY).split(":");
  const got = await scrypt(pw, Buffer.from(salt, "hex"), 64);
  return safeEqual(got.toString("hex"), hash) && stored !== null;
}

export async function setUserSession(userId: number) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const payload = `${userId}.${exp}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: MAX_AGE,
  });
}

export async function clearUserSession() {
  (await cookies()).delete(COOKIE);
}

export type SessionUser = { id: number; email: string };

/** Der eingeloggte Nutzer oder null. */
export async function getUser(): Promise<SessionUser | null> {
  if (!userAuthEnabled()) return null;
  const v = (await cookies()).get(COOKIE)?.value;
  const [id, exp, sig] = (v ?? "").split(".");
  if (!id || !exp || !sig || !/^\d+$/.test(id) || !/^\d+$/.test(exp)) return null;
  if (Number(exp) < Date.now() / 1000 || !safeEqual(sig, sign(`${id}.${exp}`))) return null;
  const u = await prisma.user.findUnique({ where: { id: Number(id) }, select: { id: true, email: true } }).catch(() => null);
  return u;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Nur interne Pfade als Ziel nach dem Login. */
export function safeNext(n: string | null | undefined): string {
  return n && n.startsWith("/") && !n.startsWith("//") && !n.includes("\\") ? n : "/";
}
