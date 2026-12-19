<p align="center">
  <img src="branding/lockup/cm2020-lademonitor-lockup-dark.svg" alt="CM2020 Lademonitor" width="420">
</p>

<h1 align="center">CM2020 Lademonitor</h1>

<p align="center">🇩🇪 <b>Deutsch</b> | 🇬🇧 <a href="README.en.md">English</a></p>

<p align="center">Für den Voltcraft Charge Manager 2020</p>

<p align="center"><a href="https://www.buymeacoffee.com/RetroPeter"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a></p>

Der **CM2020 Lademonitor** liest die Messwerte des Ladegeräts Voltcraft Charge Manager 2020 über
die serielle Schnittstelle, zeigt alle zehn Schächte live an, zeichnet Lade- und Entladekurven auf
und führt ein Archiv der eigenen Akkus mit ihrer gemessenen Kapazität. Die Software des Herstellers
gibt es seit Jahren nicht mehr; der Lademonitor ersetzt sie für Windows, später auch für den Mac.

> Das Ladegerät sendet nur Daten. Programme lassen sich nach heutigem Wissensstand nicht vom PC aus
> starten oder ändern; der Lademonitor liest mit und wertet aus.

<p align="center">
  <img src="docs/img/live.png" alt="Live-Übersicht mit allen zehn Schächten (Beispieldaten)" width="900">
</p>
<p align="center">
  <img src="docs/img/kurven.png" alt="Spannung und Strom eines Laufs mit Lade- und Entladephase (Beispieldaten)" width="900">
</p>

## Funktionen

- **Live:** alle zehn Schächte mit Programm, Phase, Spannung, Strom, geladener und entladener
  Kapazität, Laufzeit und Verlaufslinie
- **Kurven:** Spannung und Strom eines Laufs über die Zeit, Entladephasen hinterlegt,
  Leerlauf-Messpunkte markiert, Export als CSV (auf Deutsch mit Semikolon und Dezimalkomma)
- **Läufe:** Start und Ende erkennt der Lademonitor selbst; jeder Lauf wird mit allen Messwerten
  gespeichert
- **Akkus:** Akkus anlegen und einem Schacht zuordnen; Tabelle mit Nennkapazität, zuletzt
  gemessener Kapazität und Zustand in Prozent, Kapazitätsverlauf und Läufe je Akku
- **Einstellungen:** Schnittstelle wählen, Verbindung merken, Rohdaten-Monitor zum Prüfen der
  Verbindung
- **Aufnahme und Wiedergabe:** den Datenstrom des Ladegeräts aufzeichnen und später ohne Gerät
  abspielen (1-, 10- oder 60-fach); Läufe aus einer Wiedergabe werden nicht gespeichert
- **Meldungen:** Windows-Benachrichtigung, wenn ein Lauf fertig ist oder das Ladegerät einen Fehler meldet
- **Neu verbinden:** bricht die Verbindung ab, versucht der Lademonitor es von selbst wieder
- **Sprache:** Deutsch und Englisch, Umschalter DE/EN unten rechts
- **Info:** das kleine „i“ unten rechts öffnet Version, Lizenz und Nutzungshinweise

## Verbindung

- RS-232 mit 9600 Baud, 8 Datenbits, keine Parität, 1 Stoppbit
- Das Ladegerät braucht ein **Nullmodemkabel**. Am einfachsten ist ein USB-Nullmodem-Adapter mit
  FTDI-Chip, z. B. StarTech ICUSB232FTN. Ein normales USB-Seriell-Kabel geht mit einem
  zusätzlichen Nullmodem-Adapter.
- Windows zeigt den Adapter als `COMx`, macOS als `/dev/cu.usbserial-…`.

## Installieren

**Windows:** Unter [Releases](https://github.com/RetroPeter/CM2020-Lademonitor/releases) liegt
`CM2020 Lademonitor_<Version>_x64-setup.exe`. Herunterladen und starten. Voraussetzung ist die
Microsoft-Edge-WebView2-Laufzeit, die bei Windows 10 und 11 meist schon installiert ist. Der
Installer ist nicht signiert: Zeigt Windows „Der Computer wurde durch Windows geschützt“, über
„Weitere Informationen“ → „Trotzdem ausführen“ starten.

**Mac:** folgt.

Die Daten (Akkus, Läufe, Messwerte) liegen in einer SQLite-Datenbank im App-Datenordner, unter
Windows in `%APPDATA%\de.retropeter.cm2020lademonitor`.

## Selbst bauen

Voraussetzungen: [Rust](https://rustup.rs) und [Node.js](https://nodejs.org).

```bash
git clone https://github.com/RetroPeter/CM2020-Lademonitor
cd CM2020-Lademonitor
npm install
npm run tauri dev        # starten
npm run tauri build      # Installer bauen
```

Die Oberfläche in `src/` ist reines HTML, CSS und JavaScript ohne eigenen Build-Schritt.

Auf GitHub baut **Actions › Windows-Build › Run workflow** die Tests und den Installer; das Ergebnis
liegt danach als Download beim Lauf.

## Projektaufbau

```
src/                     Oberfläche (Live, Kurven, Akkus, Einstellungen, Info), texte.js: Deutsch/Englisch
src-tauri/src/protokoll.rs  Datensätze des Ladegeräts lesen, Datenstrom synchronisieren
src-tauri/src/monitor.rs    serielle Verbindung, Neuverbinden, Wiedergabe, Läufe erkennen
src-tauri/src/rohdaten.rs   Rohdaten aufzeichnen und Aufnahmen lesen
src-tauri/src/speicher.rs   SQLite-Datenbank für Akkus, Läufe und Messwerte
src-tauri/src/lib.rs        Befehle für die Oberfläche
branding/                Logo, Schriftzug, App-Symbole
```

Änderungen je Version stehen in [`CHANGELOG.md`](CHANGELOG.md).

## Protokoll

Das Ladegerät sendet ohne Aufforderung je Schacht einen Datensatz zu 22 Byte (Big-Endian), ohne
Start- und Endmarke und ohne Prüfsumme. Die Beschreibung stammt aus dem Projekt
[cm2020 auf SourceForge](https://cm2020.sourceforge.net/).

| Byte | Inhalt |
|---|---|
| 1 | Schacht 1–10 (9 = A, 10 = B) |
| 4 | oben Status (Bit 3 = Fehler), unten Programm (7 CHA, 8 DIS, 9 CHK, A CYC, B ALV) |
| 5 | Phase (0 leer, 1/3/5 laden, 2/4/6 entladen, 7 Erhaltung, 8 fertig) |
| 6–8 | geladene Kapazität in 1/100 mAh |
| 9–11 | entladene Kapazität in 1/100 mAh |
| 12–13 | Spannung in mV |
| 14–15 | Strom in mA |
| 16–17 | Laufzeit in Stunden und Minuten |
| 18 | 0x0A / 0x8A: Messpunkt, Werte gültig (beim Laden Leerlaufspannung) |
| 19 | 0x1F: Akku eingelegt |
| 21 | maximaler Ladestrom in 100 mA |
| 22 | Zähler, läuft rückwärts |

## Zweckbestimmung

Der CM2020 Lademonitor ist ein kostenloses, nicht-kommerzielles Open-Source-Werkzeug zum Anzeigen,
Aufzeichnen und Auswerten der Messwerte des Charge Manager 2020. Er steuert das Ladegerät nicht und
ist keine Sicherheitsüberwachung: Er warnt nicht vor Überhitzung, Brand oder defekten Akkus. Die
Messwerte stammen vom Ladegerät und sind ohne Gewähr. Der Lademonitor ist kein Produkt von Conrad
oder Voltcraft und nicht mit ihnen verbunden. Die vollständigen Hinweise stehen in der App unter
„Info“. Fehler bitte über die [Issues](https://github.com/RetroPeter/CM2020-Lademonitor/issues) melden.

## Unterstützen

Der CM2020 Lademonitor ist kostenlos und frei. Wenn du das Projekt unterstützen willst, freue ich
mich über einen Kaffee.

<p align="center"><a href="https://www.buymeacoffee.com/RetroPeter"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a></p>

## Lizenz

© 2026 Peter Schäfer (RetroPeter) · [www.RetroPeter.de](https://www.RetroPeter.de)

Der CM2020 Lademonitor ist freie Software unter der
[GNU Affero General Public License v3.0 oder später](LICENSE) (AGPL-3.0-or-later).

**Name und Logo** „CM2020 Lademonitor“ und das Lademonitor-Logo sind davon ausgenommen (AGPL-3.0,
Abschnitt 7 c und e): Wer den Lademonitor weitergibt, muss einen eigenen Namen und ein eigenes Logo
verwenden und darf seine Fassung nicht als das Original ausgeben. Offizielle Fassungen veröffentlicht
nur der Urheber. Einzelheiten stehen in [`NOTICE.md`](NOTICE.md).

„Voltcraft“ und „Charge Manager“ sind Marken ihrer Inhaber und werden nur genannt, um das
unterstützte Gerät zu bezeichnen.

Die verwendeten Open-Source-Bausteine (Tauri, Rust-Bibliotheken, SQLite, Schriften) und ihre
Lizenzen stehen in [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
