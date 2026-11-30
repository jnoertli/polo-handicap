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
• Projekt noch nicht begonnen. Erster Schritt: Phase 1.
