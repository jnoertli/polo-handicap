-- Schreibvarianten gleichsetzen (Müller = Muller = Mueller, Strauß = Strauss, ...).
-- Entspricht normalize() und nameKey() in lib/text.ts.
UPDATE "Player" SET "searchName" = replace(replace(replace(
  replace(replace(replace(replace(replace(replace("searchName",
    'ß', 'ss'), 'æ', 'ae'), 'œ', 'oe'), 'ø', 'o'), 'đ', 'd'), 'ł', 'l'),
  'ae', 'a'), 'oe', 'o'), 'ue', 'u');

UPDATE "Player" p SET "nameKey" = COALESCE((
  SELECT string_agg(t, ' ' ORDER BY t)
  FROM (
    SELECT DISTINCT unnest(string_to_array(
      regexp_replace(regexp_replace(p."searchName", '[''’`´]', '', 'g'), '[^a-z0-9 -]+', ' ', 'g'), ' ')) AS t
  ) x
  WHERE t <> ''
), '');
