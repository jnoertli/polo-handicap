/** Kontaktadresse für Rückfragen und Löschwünsche; wird in Railway als CONTACT_EMAIL gesetzt. */
export const contactEmail = (): string | null => {
  const e = (process.env.CONTACT_EMAIL ?? "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : null;
};
