-- Bindestriche trennen Namensteile: "Klein-Bölting Udo" und "Udo Klein Boelting" sind derselbe Name.
-- Suchname: Bindestrich -> Leerzeichen
UPDATE "Player"
SET "searchName" = btrim(regexp_replace(replace("searchName", '-', ' '), '\s+', ' ', 'g'))
WHERE "searchName" LIKE '%-%';

-- Namensschlüssel: Teile am Bindestrich trennen, doppelte entfernen, sortieren (wie nameKeyParts in lib/text.ts)
UPDATE "Player" p
SET "nameKey" = (
  SELECT string_agg(t, ' ' ORDER BY t COLLATE "C")
  FROM (SELECT DISTINCT unnest(regexp_split_to_array(replace(p."nameKey", '-', ' '), '\s+')) AS t) x
  WHERE t <> ''
)
WHERE p."nameKey" LIKE '%-%';
