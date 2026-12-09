-- Quellenverzeichnis: Ergebnisse des Scout-Laufs vom 2026-12-09 (bestehende Einträge bleiben unverändert).

INSERT INTO "Source" ("fipName", "kind", "url", "note", "updatedAt")
VALUES ('Asociacion Argentina de Polo', 'WEB_PAGE', 'https://aapolo.com/jugadores', 'Public player list with handicaps (found by the scout, 2026-12-09).', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;

INSERT INTO "Source" ("fipName", "kind", "url", "note", "updatedAt")
VALUES ('Hurlingham Polo Association', 'WEB_PAGE', 'https://hpa-polo.co.uk/membership/handicap-changes/', 'Page lists the handicap change files (PDF) per season; they are change lists, not a full list (scout, 2026-12-09).', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;

INSERT INTO "Source" ("fipName", "kind", "url", "note", "updatedAt")
VALUES ('Australian Polo Federation', 'WEB_PAGE', 'https://www.australianpolo.com.au/Handicaps', 'Page links the Handicaps PDFs (alphabetical and by handicap), updated twice a year (scout, 2026-12-09).', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;

INSERT INTO "Source" ("fipName", "kind", "url", "note", "updatedAt")
VALUES ('Federacion Chilena de Polo', 'WEB_PAGE', 'https://federacionchilenadepolo.cl/jugadores/', 'Player pages; no table recognised by the scout, please check manually (2026-12-09).', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;

INSERT INTO "Source" ("fipName", "kind", "url", "note", "updatedAt")
VALUES ('Fédération Française de Polo', 'WEB_PAGE', 'https://www.francepolo.com/handicaps-nouvelles-regles-et-evolutions/', 'Handicap news with 2027 change lists (PDF: mixed, women, arena); change lists, not a full list (scout, 2026-12-09).', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;

INSERT INTO "Source" ("fipName", "kind", "url", "note", "updatedAt")
VALUES ('Deutscher Polo Verband', 'WEB_PAGE', 'https://www.dpv-poloverband.de/de/spieler', 'Player page; no table recognised by the scout, please check manually (2026-12-09).', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;

INSERT INTO "Source" ("fipName", "kind", "url", "note", "updatedAt")
VALUES ('Austrian Polo Association', 'WEB_PAGE', 'https://poloplus10.com/polosport/handicaps/', 'Handicap page on the Polo+10 site listed by FIP (scout, 2026-12-09).', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;

INSERT INTO "Source" ("fipName", "kind", "url", "note", "updatedAt")
VALUES ('Egyptian Polo Federation', 'WEB_PAGE', 'https://egyptpolo.com/players/', 'Player table (about 80 rows) (scout, 2026-12-09).', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;

INSERT INTO "Source" ("fipName", "kind", "note", "updatedAt")
VALUES ('Canadian Polo Association', 'UNKNOWN', 'Website https://www.polocanada.ca/ : the scout found no handicap page or file on the first level (2026-12-09). Check manually or ask the association.', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;

INSERT INTO "Source" ("fipName", "kind", "note", "updatedAt")
VALUES ('United States Polo Association', 'UNKNOWN', 'Handicap changes are published as news posts on uspolo.org (found by web search, not verified by the scout; the site blocks automated access). Contact: handicaps@uspolo.org.', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;

INSERT INTO "Source" ("fipName", "kind", "note", "updatedAt")
VALUES ('Indian Polo Association', 'UNKNOWN', 'Possible website https://ipa.co.in/ (found by web search, not verified). A compliance document there says the players list is published on the website.', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;

INSERT INTO "Source" ("fipName", "kind", "note", "updatedAt")
VALUES ('Real Federación Española de Polo', 'UNKNOWN', 'Possible website https://rfepolo.org/ (found by web search, not verified).', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;
