# Änderungen / Changelog

## 0.2.5 (2026-12-19)

- Rohdaten aufzeichnen: speichert den Datenstrom des Ladegeräts als Textdatei in den Download-Ordner (unter Einstellungen › Rohdaten)
- Aufnahme abspielen: verhält sich wie das angeschlossene Gerät, wahlweise 1-, 10- oder 60-fach; Läufe aus einer Wiedergabe landen nicht im Akku-Archiv

---

- Record raw data: saves the charger's data stream as a text file to the Downloads folder (under Settings › Raw data)
- Play a recording: behaves like the connected charger, at 1×, 10× or 60× speed; runs from a playback do not end up in the battery archive

## 0.2.4 (2026-12-19)

- Deutsch und Englisch: Umschalter DE/EN unten rechts neben dem „i“, wie bei Cartarium; ohne Wahl gilt die Sprache des Systems
- Alle Texte, Meldungen, Zahlen- und Datumsformate wechseln mit; der CSV-Export auf Englisch nutzt Komma und Dezimalpunkt

---

- German and English: DE/EN switch at the bottom right next to the “i”, as in Cartarium; without a choice the system language applies
- All texts, notifications, number and date formats follow; the English CSV export uses commas and a decimal point

## 0.2.3 (2026-12-19)

- Meldung bei Ladeende: Windows-Benachrichtigung, wenn ein Lauf fertig ist (mit Akku, geladener und entladener Kapazität) oder das Ladegerät einen Fehler meldet
- Abschaltbar unter Einstellungen; erscheint mit Name und Symbol in der installierten Fassung

---

- Notification when charging ends: a Windows notification when a run is done (with battery, charged and discharged capacity) or the charger reports an error
- Can be switched off under Einstellungen; shows name and icon in the installed version

## 0.2.2 (2026-12-19)

- Automatisch neu verbinden: Bricht die Verbindung ab (Adapter gezogen, Ruhezustand), versucht der Lademonitor es alle 3 Sekunden erneut; laufende Läufe gehen danach weiter
- Anzeige oben rechts: „getrennt · neuer Versuch …“ mit gelbem Punkt; „Trennen“ beendet auch die Versuche

---

- Automatic reconnect: if the connection drops (adapter unplugged, sleep), the Lademonitor tries again every 3 seconds; running runs continue afterwards
- Shown at the top right: “getrennt · neuer Versuch …” with a yellow dot; “Trennen” also stops the retries

## 0.2.1 (2026-12-19)

- README: Logo mit dunklem Kasten, damit es im hellen und dunklen GitHub-Design gleich gut lesbar ist

---

- README: logo in its dark box, so it reads equally well in GitHub's light and dark theme

## 0.2.0 (2026-12-19)

- Name „CM2020 Lademonitor“ und neues Logo (Akku mit Pulslinie), neue App-Symbole
- Info-Seite: kleines „i“ unten rechts mit Version, Links, Kaffee-Kasten, Lizenz und
  Zweckbestimmung; Links öffnen im Standardbrowser
- Lizenz AGPL-3.0-or-later mit NOTICE (Name und Logo ausgenommen), Liste der verwendeten Bausteine
- README auf Deutsch und Englisch, Windows-Build über GitHub Actions

---

- Name "CM2020 Lademonitor" and a new logo (battery with pulse line), new app icons
- Info page: small "i" at the bottom right with version, links, coffee box, license and
  intended use; links open in the default browser
- License AGPL-3.0-or-later with NOTICE (name and logo excepted), list of components used
- README in German and English, Windows build via GitHub Actions

## 0.1.0 (2026-12-19)

- Erste Fassung: Live-Übersicht der zehn Schächte, Kurven, Akku-Archiv, Einstellungen mit
  Rohdaten-Monitor, CSV-Export

---

- First version: live view of the ten slots, curves, battery archive, settings with raw data
  monitor, CSV export
