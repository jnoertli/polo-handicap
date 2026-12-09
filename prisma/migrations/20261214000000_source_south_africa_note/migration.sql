-- Hinweis aktualisieren: Werte mit „T“ (temporär) werden jetzt als vorläufig gespeichert.
UPDATE "Source"
SET "note" = 'Whole list on one page (Mixed and Ladies handicap, club, province). A trailing "T" means temporary; stored as temporary handicap.'
WHERE "fipName" = 'South African Polo Association' AND "note" LIKE 'Whole list on one page%not stored%';
