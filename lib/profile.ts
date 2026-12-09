import { prisma } from "@/lib/prisma";
import { PROFILE_COUNTRY_CODES } from "@/lib/countries";
import { OTHER_ROLES } from "@/lib/profile-roles";

export const ROLE_LABEL = { PROFESSIONAL: "Professional", PATRON: "Patron / Amateur" } as const;
export type RoleKey = keyof typeof ROLE_LABEL;

export type ProfileInput = { displayName: string; kind: "PLAYER" | "OTHER"; otherRole: string | null; role: RoleKey | null; countries: string[]; team: string | null; bio: string | null; contact: string | null; listed: boolean };

const clean = (v: unknown, max: number) => {
  const s = String(v ?? "").replace(/\s+/g, " ").trim();
  return s ? s.slice(0, max) : null;
};

/** Prüft und bereinigt die Eingabe; gibt eine Fehlermeldung oder die Daten zurück. */
export function parseProfile(b: Record<string, unknown> | null): { error: string } | { data: ProfileInput } {
  const displayName = clean(b?.displayName, 60);
  if (!displayName || displayName.length < 2) return { error: "Please enter your name (at least 2 characters)." };
  const kind = b?.kind === "OTHER" ? "OTHER" : "PLAYER";
  const otherRole = kind === "OTHER" ? (OTHER_ROLES as readonly string[]).find((r) => r === b?.otherRole) ?? null : null;
  if (kind === "OTHER" && !otherRole) return { error: "Please specify your role." };
  const role = kind === "PLAYER" && (b?.role === "PROFESSIONAL" || b?.role === "PATRON") ? b.role : null;
  const allowed = new Set(PROFILE_COUNTRY_CODES);
  const countries = [...new Set((Array.isArray(b?.countries) ? b.countries : []).map((c) => String(c).toUpperCase()))].filter((c) => allowed.has(c)).slice(0, 40);
  const bio = String(b?.bio ?? "").trim().slice(0, 600) || null;
  return { data: { displayName, kind, otherRole, role, countries, team: clean(b?.team, 80), bio, contact: clean(b?.contact, 120), listed: b?.listed !== false } };
}

export const getProfile = (userId: number) => prisma.profile.findUnique({ where: { userId } });
