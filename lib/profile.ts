import { prisma } from "@/lib/prisma";
import { PROFILE_COUNTRY_CODES } from "@/lib/countries";
import { OTHER_ROLES } from "@/lib/profile-roles";

export const ROLE_LABEL = { PROFESSIONAL: "Professional", PATRON: "Patron / Amateur" } as const;
export type RoleKey = keyof typeof ROLE_LABEL;

export type ProfileInput = { displayName: string; kind: "PLAYER" | "OTHER"; otherRole: string | null; role: RoleKey | null; countries: string[]; team: string | null; bio: string | null; contact: string | null; phone: string | null; listed: boolean };

const clean = (v: unknown, max: number) => {
  const s = String(v ?? "").replace(/\s+/g, " ").trim();
  return s ? s.slice(0, max) : null;
};

/** Prüft und bereinigt die Eingabe; gibt eine Fehlermeldung oder die Daten zurück. */
/** Internationale Nummer („+41 79 123 45 67“ oder „0041…“); gibt null (leer) oder die bereinigte Nummer zurück, undefined bei Fehler. */
export function parsePhone(v: unknown): string | null | undefined {
  let t = String(v ?? "").trim();
  if (!t) return null;
  if (t.startsWith("00")) t = "+" + t.slice(2);
  if (!/^\+[\d\s().-]+$/.test(t)) return undefined;
  const digits = t.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return undefined;
  return "+" + digits;
}

export function parseProfile(b: Record<string, unknown> | null): { error: string } | { data: ProfileInput } {
  const displayName = clean(b?.displayName, 60);
  if (!displayName || displayName.length < 2) return { error: "Please enter your name (at least 2 characters)." };
  const kind = b?.kind === "OTHER" ? "OTHER" : "PLAYER";
  const otherRole = kind === "OTHER" ? (OTHER_ROLES as readonly string[]).find((r) => r === b?.otherRole) ?? null : null;
  if (kind === "OTHER" && !otherRole) return { error: "Please specify your role." };
  const role = kind === "PLAYER" && (b?.role === "PROFESSIONAL" || b?.role === "PATRON") ? b.role : null;
  const allowed = new Set(PROFILE_COUNTRY_CODES);
  const countries = [...new Set((Array.isArray(b?.countries) ? b.countries : []).map((c) => String(c).toUpperCase()))].filter((c) => allowed.has(c)).slice(0, 40);
  const phone = parsePhone(b?.phone);
  if (phone === undefined) return { error: "Please enter the phone number with country code, e.g. +41 79 123 45 67." };
  const bio = String(b?.bio ?? "").trim().slice(0, 600) || null;
  return { data: { displayName, kind, otherRole, role, countries, team: clean(b?.team, 80), bio, contact: clean(b?.contact, 120), phone, listed: b?.listed !== false } };
}

export const getProfile = (userId: number) => prisma.profile.findUnique({ where: { userId } });
