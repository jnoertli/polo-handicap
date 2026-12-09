-- Quellenverzeichnis: Südafrika (SAPA) veröffentlicht die Handicap-Liste öffentlich auf einer Webseite.
INSERT INTO "Source" ("fipName", "kind", "url", "note", "updatedAt")
VALUES ('South African Polo Association', 'WEB_PAGE', 'https://www.sapolo.co.za/handicaps/', 'Whole list on one page (Mixed and Ladies handicap, club, province). Values with suffix "T" are not stored until the meaning is confirmed.', CURRENT_TIMESTAMP)
ON CONFLICT ("fipName") DO NOTHING;
