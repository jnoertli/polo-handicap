-- Korrektur auf Wunsch des Nutzers (2026-12-17): Das australische Handicap (APA) gehört zu
-- „Raul (h) Laplacette“, nicht zu „Raul Laplacette“. Es wird nur verschoben, wenn beide Spieler
-- eindeutig vorhanden sind und beim Ziel kein Eintrag derselben Liste/Kategorie existiert.
DO $$
DECLARE
  src int; dst int; moved int;
BEGIN
  SELECT count(*), min(id) INTO moved, src FROM "Player" WHERE lower(trim("fullName")) = 'raul laplacette';
  IF moved <> 1 THEN RAISE NOTICE 'skipped: % players named Raul Laplacette', moved; RETURN; END IF;
  SELECT count(*), min(id) INTO moved, dst FROM "Player" WHERE lower(trim("fullName")) = 'raul (h) laplacette';
  IF moved <> 1 THEN RAISE NOTICE 'skipped: % players named Raul (h) Laplacette', moved; RETURN; END IF;
  IF EXISTS (
    SELECT 1 FROM "Handicap" a JOIN "HandicapList" l ON l.id = a."listId" JOIN "Committee" c ON c.id = l."committeeId"
    JOIN "Handicap" b ON b."listId" = a."listId" AND b."category" = a."category" AND b."playerId" = dst
    WHERE a."playerId" = src AND c."country" = 'Australia'
  ) THEN RAISE NOTICE 'skipped: conflict'; RETURN; END IF;
  UPDATE "Handicap" h SET "playerId" = dst
  FROM "HandicapList" l JOIN "Committee" c ON c.id = l."committeeId"
  WHERE h."listId" = l.id AND h."playerId" = src AND c."country" = 'Australia';
END $$;
