-- Einheitliche Kürzel: Italien zeigte den ausgeschriebenen Namen, weil kein Kürzel hinterlegt war.
UPDATE "Committee" SET "abbreviation" = 'FISE' WHERE "countryCode" = 'IT' AND "abbreviation" = '';
