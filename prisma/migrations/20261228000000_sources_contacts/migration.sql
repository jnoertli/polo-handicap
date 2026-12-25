-- Quellen und Kontakte, am 2026-12-25 auf den öffentlichen Verbandsseiten gefunden (nur Links und allgemeine Verbands-Adressen, keine Listendateien).

-- Spanien: RFEP hat die Liste 2027 am 2026-12-23 veröffentlicht (PDF, 24 Seiten, Spalten HCP 2026 / HCP 2027).
INSERT INTO "Source" ("fipName", "kind", "url", "fileLink", "contactEmail", "nextStep", "note", "updatedAt")
VALUES ('Real Federación Española de Polo', 'WEB_PAGE', 'https://rfepolo.org/index.php/handicaps-2027/',
  'https://rfepolo.org/wp-content/uploads/2026/12/COMITE-HCP-RFEP-DICIEMBRE-2026-DEFINITIVO.pdf', 'info@rfepolo.org',
  'Import the PDF via /admin (columns Nombre, Apellido1, Apellido2, HCP 2026, HCP 2027; check the Valid from date, probably 2027-01-01).',
  'Public page and PDF on rfepolo.org (found 2026-12-25). Full list, 24 pages. Values in brackets and codes such as SH: meaning not confirmed, do not interpret.', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO UPDATE SET
  "kind" = 'WEB_PAGE',
  "url" = COALESCE("Source"."url", EXCLUDED."url"),
  "fileLink" = COALESCE("Source"."fileLink", EXCLUDED."fileLink"),
  "contactEmail" = COALESCE("Source"."contactEmail", EXCLUDED."contactEmail"),
  "nextStep" = COALESCE("Source"."nextStep", EXCLUDED."nextStep"),
  "note" = EXCLUDED."note";

-- Neuseeland: Handicap-Listen je Saison als Webseiten (2026/27 gültig ab 1. November 2026).
INSERT INTO "Source" ("fipName", "kind", "url", "nextStep", "note", "updatedAt")
VALUES ('New Zealand Polo Association', 'WEB_PAGE', 'https://www.polo.org.nz/Handicap-List-1/handicap-list-202627-1',
  'Check the page structure (no HTML table found), then import by copy to CSV or write a parser. Valid from 2026-11-01 per the page.',
  'Season lists are public pages on polo.org.nz (found 2026-12-25). No generic contact e-mail on the site; ask via the Contact Us page.', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO UPDATE SET
  "kind" = 'WEB_PAGE',
  "url" = COALESCE("Source"."url", EXCLUDED."url"),
  "nextStep" = COALESCE("Source"."nextStep", EXCLUDED."nextStep");

-- Allgemeine Verbands-Adressen von den eigenen Websites.
UPDATE "Source" SET "contactEmail" = 'enquiries@hpa-polo.co.uk' WHERE "fipName" = 'Hurlingham Polo Association' AND "contactEmail" IS NULL;
UPDATE "Source" SET "contactEmail" = 'communication@francepolo.com' WHERE "fipName" = 'Fédération Française de Polo' AND "contactEmail" IS NULL;
