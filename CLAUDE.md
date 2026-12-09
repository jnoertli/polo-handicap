CLAUDE.md – Global Polo Handicap Database
Ziel
Eine frei zugängliche Web-App, die die Handicap-Listen aller nationalen Polo-Handicap-Komitees in einer Datenbank vereint. Jeder kann über eine einfache Suchleiste einen Spieler finden und seine Handicaps pro Land sehen.
Kernlogik (nicht verhandelbar)
• Jede Handicap-Liste stammt von genau einem Land bzw. Komitee.
• Ein Handicap gilt nur für das Land seiner Liste.
• Ein Spieler kann in verschiedenen Ländern unterschiedliche Handicaps haben. Diese Unterschiede transparent zu zeigen, ist der Kernwert der App.
• Jedes Handicap braucht eine Quelle (welche Liste, welches Datum). Keine erfundenen oder geschätzten Daten.
Tech-Stack
• Backend: Node.js mit TypeScript und Express (oder Next.js mit API-Routen, wenn einfacher)
• Datenbank: PostgreSQL als Railway-Postgres (keine lokale Datenbank)
• ORM: Prisma
• Frontend: Next.js mit React und Tailwind, eine Seite mit zentraler Suchleiste
• Code-Verwaltung: GitHub. Hosting: Railway mit automatischem Deploy aus dem main-Branch
Datenmodell
• Country/Committee: id, Land, Name des Komitees, Ansprechperson, Website
• Player: id, Vorname, Nachname, Geburtsjahr (optional), Nationalität (optional)
• HandicapList: id, Komitee, Gültig ab, Quelldatei, Importdatum
• Handicap: id, Spieler, Liste, Wert (z. B. −2 bis 10), Kategorie (Herren, Damen, Arena, falls vorhanden)
• Spieler-Dubletten über Länder hinweg werden zusammengeführt. Unsichere Treffer werden zur manuellen Prüfung markiert, nicht automatisch gemerged.
Funktionen nach Phasen
Phase 1 – Erster Prototyp auf Railway
• Datenbank und Schema aufsetzen, Beispieldaten aus einer echten Liste importieren
• Suchseite: Eingabe eines Namens, Live-Treffer, Klick zeigt Spielerprofil mit allen Handicaps pro Land
• Kein lokales Hosting: Claude Code arbeitet im Browser direkt im GitHub-Repository, getestet wird über die Railway-Live-URL
Phase 2 – Import
• Import von Excel- und CSV-Listen über ein Skript bzw. eine Admin-Seite
• Spalten-Zuordnung pro Komitee speicherbar
• Danach: PDF- und Word-Import (Text extrahieren, Vorschau zur Kontrolle vor dem Speichern)
Phase 3 – Online
• Repository auf GitHub, Railway-Projekt mit Postgres verbinden
• Umgebungsvariablen (DATABASE_URL) in Railway setzen
• Jeder Push auf main deployt automatisch, damit Janik jeden Stand live ansehen und Feedback geben kann
Phase 4 – Später
• Verzeichnis der Komitees mit Verantwortlichen
• Transparente Darstellung der offiziellen HPA-Handicap-Kriterien
• Admin-Login für Komitees, um ihre Listen selbst hochzuladen
Arbeitsregeln für Claude Code
• In kleinen Schritten bauen. Nach jedem Schritt erklären, was gebaut wurde und wie man es auf Railway testet.
• Vor größeren Änderungen kurz den Plan nennen und auf Bestätigung warten.
• Keine Fake-Daten in der Produktionsdatenbank. Testdaten klar als solche kennzeichnen.
• Regelmäßig committen, mit verständlichen Commit-Nachrichten.
• Das Frontend so einfach wie möglich halten: eine Suchleiste, klare Ergebnisse, auch mobil gut nutzbar.
• Am Ende jeder Sitzung den aktuellen Stand und die nächsten Schritte unten in dieser Datei unter Stand festhalten.
Stand
• App heißt „HandicAPP, by Standing Rock“. Branding: Farbe #ff5800, Federn-Bildmarke (public/feathers.png), Schriften laut Manual (Adelle, Buenos Aires) nur als freie Ersatzschriften.
• Gebaut und auf Railway deployt: Next.js + Prisma, Healthcheck /api/health, Schema (4 Migrationen), Live-Suche (/api/search), Spielerseite (/player/[id]), Startseite mit Zählern/Chips aus der DB.
• Admin: /admin (Passwort in Railway-Variable ADMIN_PASSWORD, mind. 12 Zeichen). Import-Assistent für .xlsx, .csv, .pdf und .docx (PDF/Word: Tabelle wird extrahiert und zur Kontrolle komplett angezeigt; PDF-Spalten aus den linken Kanten der Datenzeilen erkannt, Näherung; kein altes .doc): Komitee wählen oder anlegen (Vorbelegung aus FIP-Verzeichnis), „Gültig ab“ (aus „Stand:“ oder manuell), Spalten-Zuordnung (wird pro Komitee in Committee.importMapping gespeichert), Vorschau mit Warnungen, dann Speichern. Code: lib/import/{table,values,engine}.ts, components/ImportWizard.tsx, app/api/admin/import. Nicht lesbare Werte („?“) werden nie gespeichert; Zeilen ohne lesbaren Wert werden nicht importiert und in der Vorschau gelistet.
• Namensvarianten: Beim Abgleich (nameKey, lib/text.ts nameKeyParts) gilt die Angleichung NUR für den Nachnamen; Vornamen müssen exakt stimmen (nur Akzente egal). Die Suche (searchName, normalize()) ist für alle Namensteile tolerant. normalize() setzt Müller/Muller/Mueller, Schäfer/Schaefer, Strauß/Strauss, Møller/Moller gleich (ae/oe/ue → a/o/u, ß → ss); gilt für Suche (searchName) und Zuordnung (nameKey). Migration 20261204000000_name_folding rechnet Altdaten um; der Scan-Knopf berechnet beides bei Bedarf erneut. Verwandte Namen (zweiter Vorname fehlt, z. B. „Pierandrea Mueller“ / „Pierandrea Filippo Muller“) gelten als Verdacht (nameRelation in lib/text.ts) und werden vom Knopf nur dann gemerged, wenn der erste Vorname gleich ist, alle auf beiden Seiten bekannten Angaben (Geburtsjahr, Nationalität, Club) übereinstimmen und mindestens eine davon bestätigt; sonst bleibt es offen. Bei Merge bleibt der vollständigere Name. Knopf „Merge players with identical names“ (lib/merge.ts mergeSameNames) führt bestehende Doppelte (Muller/Mueller) zusammen, außer bei verschiedenen bekannten Geburtsjahren/Nationalitäten oder Handicap in derselben Liste und Kategorie.
• Spieler-Zuordnung: Namensschlüssel (sortierte Namensteile, reihenfolgeunabhängig) + gleiches Geburtsjahr = derselbe Spieler; gleicher Name in früherer Liste desselben Komitees ohne widersprüchliches Jahr ebenfalls; ebenso gleicher Name + übereinstimmende Nationalität (SUI = Schweiz), wenn das Geburtsjahr nur auf einer Seite bekannt ist und es genau einen Treffer gibt (lib/import/values.ts nationalitiesAgree). Namenszusätze wie (H)/(N)/Jnr/Sr werden nur für Verdachtsfälle ignoriert (lib/text.ts baseNameKey), nie für automatische Zuordnung; Knopf „Scan all players for possible duplicates“ findet solche Paare in schon importierten Daten. Alles Unsichere → neuer Spieler + DuplicateCandidate, Prüfung unter /admin/duplicates (zusammenführen oder „verschiedene Personen“). Nie automatisch beim Import gemerged. /admin/duplicates hat zwei Knöpfe: „Merge all safe pairs“ (nur sichere Paare) und „Merge ALL pairs“ (auf ausdrücklichen Wunsch des Nutzers; lässt Paare mit zwei verschiedenen bekannten Geburtsjahren offen).
• AAP-Gesamtliste (aapolo.com/jugadores, Stand 2026-12-02, auf ausdrückliche Anweisung des Nutzers abgerufen: 3.789 Einträge, 3.788 importierbar; „INFORMACION AAP“ ist ein Platzhalter-Konto und wird ausgelassen). Die Seite lädt die Liste per POST /jugadores/filtrar (CSRF-Token, 20 pro Seite). Kategorien der AAP: General, Femenino, Amateur (AMATEUR), Juvenil (YOUTH). 91 „temporale“ Handicaps der Quelle werden nicht gesondert gespeichert. CSV-Aufbereitung nur im Scratch, nie im Repo.
• HPA (England, GB): Datei SR_Handicap_Changes_2627_List.xlsx mit „Current H'cap“ (Liste Gültig ab 2026-01-01) und „2027 H'cap“ (zweiter Import derselben Datei, Gültig ab 2027-01-01, Vermerk „Announced for the 2027 season“). „CF“/„NR“ in der 2027-Spalte: Bedeutung unbekannt, nicht gespeichert. Gruppenspalte (ARP/8-12 Goal/15-22 Goal) und graue „Brackets“ werden nicht gespeichert.
• Listen mit Zukunftsdatum: HandicapList.note (Vermerk). Spielerseite zeigt pro Komitee die aktuell gültige Liste (neueste mit Gültig ab ≤ heute) und darunter die angekündigte nächste Liste (lib/queries.ts pickLists); Suche zeigt nur die gültige.
• AAP-Liste: Komitee Argentinien (AAP). „HCP General“ = Kategorie GENERAL (nicht als Herren gedeutet), „HCP Femenino“ = WOMEN. Quelldatei und Stand werden bei jedem Handicap gespeichert. Listendateien enthalten personenbezogene Daten und kommen nie ins Repo.
• Branding Traumfänger: Bildmarke (Kreis mit zwei Federn, public/feathers.png) oben rechts auf der Spielerseite und als Wasserzeichen auf der Weltkugel (1/3 der früheren Größe = 29 % der Kugelhöhe, mittig). Es wird auf der Leinwand gezeichnet (Globe.tsx, FEATHER_ALPHA): über Ozean und Kontinenten, unter den Ländern mit Handicap. Drei Orange-Stufen: Kontinente dunkel (#4a1d06), Federn mittel, Länder des Spielers knallig (#ff5800). Handicap-Blasen stehen neben dem Land (rechts, links, oben oder unten, je nach Platz in der Kugel) mit weißer Verbindungslinie, damit der Umriss frei bleibt; kleine Kürzel-Chips im Associations-Tab bleiben auf dem Punkt. Kugel mit orangem Ring.
• Startseite: oben „HandicAPP“ (Live-Text, components/Logo.tsx Wordmark), darunter „by“, darunter das Standing-Rock-Logo als Live-Text mit Federn-Bildmarke rechts neben ROCK (components/StandingRockLogo.tsx, Link auf standing-rock.com); danach Claim, Tabs, Suche. Kein eingefügtes Logo-Bild und kein schwarzer Kasten: das CI-Beispielbild des Nutzers ist nur Vorbild und wird nie eingebunden. Schrift: Roboto Slab 700 lokal über @fontsource (Ersatz für Adelle). Weitere CI-Vorgaben (Nachricht „Gemäss CI dok…“ brach ab) nachholen, sobald geliefert.
• Associations-Tab: Marker auf der Kugel sind klickbar (Globe-Prop onSelect, GlobeMarker.id) und öffnen ein Fenster mit den FIP-Angaben (components/Directory.tsx, EntryDetails; Schließen mit ×, Klick daneben oder Esc).
• Spielerseite: Klick auf ein Handicap-Label der Kugel öffnet ein Fenster mit allen Angaben zu diesem Komitee (components/PlayerGlobe.tsx, gemeinsames components/Modal.tsx): Werte je Kategorie, Club, Stand der Liste, Quelldatei, Vermerk, angekündigte Liste, Website.
• Konten (Schritt 1 von 3, Migration 20261206000000_users): kostenlose Registrierung/Login mit E-Mail + Passwort (/register, /login, app/api/auth/*, lib/user-auth.ts: scrypt, signiertes Cookie handicapp_user 30 Tage, Geheimnis AUTH_SECRET oder ersatzweise ADMIN_PASSWORD; Rate-Limit lib/rate-limit.ts im Speicher). Ohne Login: Suche und Namen sichtbar, Handicap-Werte nicht (Suche liefert value null, Spielerseite zeigt 🔒; Werte werden gar nicht erst an den Browser gesendet). Zustimmung zu Datenschutz-Hinweis bei Registrierung. Schritt 2 fertig (Migration 20261207000000_profiles): Profil/Steckbrief (/me bearbeiten, /u/[id] ansehen nur für eingeloggte User; Name, Profi oder Patron/Amateur, Länder, Team, Kurztext, Kontaktangabe, Schalter „im Verzeichnis zeigen“ (listed); getrennt vom Handicap-Spieler; lib/profile.ts, components/ProfileForm.tsx); „Delete my account“ löscht Konto und Profil (DELETE /api/account); nach der Registrierung geht es auf /me. Noch offen: Schritt 3 Mitgliederverzeichnis /members und Profilseite /u/[id] nur für eingeloggte User, Konto löschen, Datenschutzerklärung, E-Mail-Bestätigung/Passwort vergessen (braucht E-Mail-Dienst).
• Weltkugel auf der Spielerseite (components/Globe.tsx, d3-geo, Canvas) in Corporate-Farben; Marker-Positionen von Hand in lib/countries.ts (neue Länder dort ergänzen), Kartendaten in public/world-110m.json.
• FIP-Verzeichnis: Startseite hat zwei Tabs (Search players / Associations, URL ?tab=associations). Daten in data/fip-members.json, erzeugt mit `npx tsx scripts/fetch-fip-members.ts` aus https://www.fippolo.com/members (Parser lib/fip-parse.ts; Stand 2026-12-02: Seite nennt 86 Mitglieder, listet 91 Einträge). Die Seite enthält Präsident/Chairman/Delegate, Adresse, Website, Status, Zone, aber keine E-Mail/Telefon. Kürzel (lib/countries.ts ABBREVIATION) nur wo bekannt, sonst ISO-Ländercode. Für Zugriff auf fippolo.com braucht die Cloud-Umgebung den Host in der Netzwerk-Freigabe.
• Quellenverzeichnis: /admin/sources (Model Source, Migration 20261205000000_sources). Ein Eintrag je FIP-Mitglied (Art der Quelle, Link, Notiz, zuletzt geprüft) plus Abdeckung aus der Datenbank (Spielerzahl, Stand der Liste; „Up to date“ / älter als 1 Jahr / keine Liste). Geplant: wöchentlicher Prüf-Job auf Railway mit Änderungserkennung (Prüfsumme), Wartebereich „Pending updates“ mit Diff und Freigabe per Klick, nie automatisch überschreiben; vollautomatischer Abruf nur, wo der Verband es erlaubt. Die Seite soll öffentlich bleiben: Seite „Data sources“ und Kontakt für Löschwünsche ergänzen.
• Nächste Schritte: vom Nutzer erhaltene Länderlisten (Excel/CSV/PDF/Word) nacheinander importieren; Wartebereich und wöchentlicher Prüf-Job; AAP- und italische Liste (CSV) über /admin importieren und auf Railway prüfen, Dubletten unter /admin/duplicates durchsehen; PDF-/Word-Import auf Railway mit echten Dateien prüfen (lokal nur mit dem italienischen PDF getestet: 202 Zeilen identisch zur CSV bis auf „?“); Footer-Seiten (About, Data sources); Schriftlizenzen klären.
