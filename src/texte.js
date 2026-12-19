"use strict";

/**
 * Alle Texte der Oberfläche auf Deutsch und Englisch. `{name}` wird durch Werte ersetzt.
 * Schlüssel mit `.html` enthalten festes Markup (nur fett gesetzte Überschriften).
 */
const TEXTE = {
  de: {
    "titel.ansichten": "Ansichten",
    "reiter.live": "Live",
    "reiter.kurven": "Kurven",
    "reiter.akkus": "Akkus",
    "reiter.einstellungen": "Einstellungen",

    "verbindung.aus": "nicht verbunden",
    "verbindung.an": "{port} · 9600 Baud · verbunden",
    "verbindung.wartet": "{port} · getrennt · neuer Versuch …",
    "verbindung.verbinden": "Verbinden",
    "verbindung.trennen": "Trennen",

    "phase.leer": "Leer",
    "phase.laden": "Laden",
    "phase.entladen": "Entladen",
    "phase.erhaltung": "Fertig · Erhaltung",
    "phase.fertig": "Fertig",
    "phase.fehler": "Fehler",

    "live.titel": "Live-Übersicht",
    "schacht": "Schacht",
    "schacht.nr": "Schacht {nr}",
    "geladen": "geladen",
    "entladen": "entladen",
    "akku.keiner": "kein Akku",
    "akku.nichtZugeordnet": "kein Akku zugeordnet",

    "fuss.leer": "Noch keine Daten empfangen",
    "fuss.letzter": "Letzter Datensatz vor {sek} s",
    "fuss.belegt": "{n} von 10 Schächten belegt",
    "fuss.info": "Info und Lizenz",
    "fuss.sprache": "Sprache",

    "kurven.schaechte": "Schächte",
    "kurven.spannung": "Spannung",
    "kurven.strom": "Strom",
    "kurven.messpunkt": "Messpunkt (Leerlauf)",
    "kurven.leer": "Für diesen Schacht gibt es noch keine Aufzeichnung.",
    "kurven.spannungsverlauf": "Spannungsverlauf",
    "kurven.stromverlauf": "Stromverlauf",
    "kurven.laeuft": "läuft · {phase} · seit {dauer}",
    "kurven.laufVom": "Lauf vom {datum}",
    "kurven.offen": " · nicht abgeschlossen",
    "kurven.messwerte": "Messwerte",
    "kurven.leerlauf": "Leerlauf",
    "kurven.laufzeit": "Laufzeit",
    "kurven.akkuImSchacht": "Akku in diesem Schacht",
    "kurven.zuordnung": "Zuordnung",
    "kurven.ersterAkku": "Lege unter „Akkus“ zuerst einen Akku an.",
    "kurven.akkuInfo": "{nenn} mAh Nenn · zuletzt gemessen: {gemessen}",
    "kurven.gemessenWert": "{mah} mAh ({prozent} %)",
    "kurven.nochNicht": "noch nicht",
    "kurven.csv": "CSV exportieren",
    "kurven.gespeichert": "Gespeichert: {pfad}",
    "kurven.exportFehler": "Export fehlgeschlagen: {fehler}",

    "akkus.titel": "Akkus",
    "akkus.anzahl.1": "1 Akku",
    "akkus.anzahl": "{n} Akkus",
    "akkus.neu": "Akku anlegen",
    "akkus.name": "Name",
    "akkus.typ": "Typ",
    "akkus.nenn": "Nenn",
    "akkus.gemessen": "Gemessen",
    "akkus.zustand": "Zustand",
    "akkus.laeufe": "Läufe",
    "akkus.zuletzt": "Zuletzt",
    "akkus.hinweis": "Gemessen = entladene Kapazität des letzten vollständigen Laufs mit CHK, CYC oder ALV, in mAh.",
    "akkus.nichtGemessen": "noch nicht gemessen",
    "akkus.austauschen": " · austauschen",
    "akkus.kapazitaetJeLauf": "Gemessene Kapazität je Lauf",
    "akkus.kapazitaetsverlauf": "Kapazitätsverlauf, Nennkapazität {nenn} mAh",
    "akkus.abZwei": "Ab zwei Messungen sichtbar",
    "akkus.letzteLaeufe": "Letzte Läufe",
    "akkus.lauf": "{datum} · {programm} · Schacht {nr}",
    "akkus.laeuft": "läuft",
    "akkus.keineLaeufe": "Noch keine Läufe.",
    "akkus.loeschen": "Akku löschen",
    "akkus.loeschenFrage": "„{name}“ löschen? Die Läufe bleiben erhalten, verlieren aber die Zuordnung.",

    "dialog.titel": "Akku anlegen",
    "dialog.name": "Name",
    "dialog.nameBeispiel": "z. B. Eneloop Pro 07",
    "dialog.typ": "Typ",
    "dialog.typBeispiel": "z. B. NiMH AA",
    "dialog.nenn": "Nennkapazität (mAh)",
    "dialog.abbrechen": "Abbrechen",
    "dialog.anlegen": "Anlegen",

    "einst.verbindung": "Verbindung",
    "einst.schnittstelle": "Schnittstelle",
    "einst.neuSuchen": "Neu suchen",
    "einst.keine": "keine Schnittstelle gefunden",
    "einst.meldungen": "Meldung, wenn ein Lauf fertig ist oder das Gerät einen Fehler meldet",
    "einst.hinweis": "9600 Baud, 8 Datenbits, keine Parität, 1 Stoppbit. Das Ladegerät braucht ein Nullmodemkabel bzw. einen USB-Nullmodem-Adapter.",
    "einst.rohdaten": "Rohdaten",
    "einst.rohdatenUnter": "empfangene Bytes in Hex, neueste unten",
    "einst.leeren": "Leeren",

    "meldung.fertig": "Schacht {nr} fertig",
    "meldung.fertigText": "{wer} · geladen {geladen} · entladen {entladen}",
    "meldung.fehler": "Schacht {nr}: Fehler",
    "meldung.fehlerText": "{wer} · Das Ladegerät meldet einen Fehler.",

    "fehler.port_oeffnen": "{0} lässt sich nicht öffnen: {1}",
    "fehler.abgebrochen": "Verbindung abgebrochen: {0}",
    "fehler.pflicht": "Name und Nennkapazität sind Pflicht.",
    "fehler.schacht": "Schacht {0} gibt es nicht.",

    "info.titel": "Info",
    "info.fuer": "Für den Voltcraft Charge Manager 2020",
    "info.kaffee": "Wenn du das Projekt unterstützen willst, freue ich mich über einen Kaffee. Der CM2020 Lademonitor bleibt kostenlos und frei.",
    "info.lizenz": "Freie Software unter der GNU Affero General Public License, Version 3 oder später.",
    "info.quellcode": "Quellcode",
    "info.fehlerMelden": "Fehler melden",
    "info.lizenzen": "Lizenzen",
    "info.zweck": "Zweckbestimmung und Nutzungshinweise",
    "info.zweck1.html": "<b>1. Wofür der CM2020 Lademonitor gedacht ist.</b> Anzeigen, Aufzeichnen und Auswerten der Messwerte, die der Voltcraft Charge Manager 2020 über seine serielle Schnittstelle sendet, und Verwalten eigener Akkus.",
    "info.zweck2.html": "<b>2. Was er nicht macht.</b> Er steuert das Ladegerät nicht: Er startet und stoppt keine Programme und greift nicht in das Laden ein. Für das sichere Laden ist allein das Ladegerät zuständig.",
    "info.zweck3.html": "<b>3. Keine Sicherheitsüberwachung.</b> Nicht dafür entwickelt oder geprüft, vor Überhitzung, Brand oder defekten Akkus zu warnen. Bitte die Hinweise der Hersteller von Ladegerät und Akkus beachten und nicht unbeaufsichtigt laden.",
    "info.zweck4.html": "<b>4. Messwerte ohne Gewähr.</b> Die Werte stammen vom Ladegerät, das Protokoll ist vom Hersteller nicht offiziell beschrieben. Abweichungen sind möglich; die Anzeige ist kein kalibriertes Messgerät.",
    "info.zweck5.html": "<b>5. Daten sichern.</b> Akkus, Läufe und Messwerte liegen lokal in einer Datenbank im App-Datenordner. Bitte regelmäßig zusätzlich sichern.",
    "info.zweck6.html": "<b>6. Open Source und unabhängig.</b> Kostenlos und außerhalb einer Geschäftstätigkeit bereitgestellt; der Quellcode ist öffentlich. Kein Produkt von Conrad oder Voltcraft und nicht mit ihnen verbunden.",
    "info.zweck7.html": "<b>7. Updates.</b> Fehlerbehebungen und Sicherheits-Updates nach Möglichkeit. Bitte immer die aktuelle Version nutzen.",
    "info.zweck8.html": "<b>8. Kontakt.</b> Fehler und Sicherheitslücken bitte über GitHub Issues melden.",
    "info.sicherheit": "Fehler und Sicherheitslücken melden",
  },

  en: {
    "titel.ansichten": "Views",
    "reiter.live": "Live",
    "reiter.kurven": "Curves",
    "reiter.akkus": "Batteries",
    "reiter.einstellungen": "Settings",

    "verbindung.aus": "not connected",
    "verbindung.an": "{port} · 9600 baud · connected",
    "verbindung.wartet": "{port} · disconnected · retrying …",
    "verbindung.verbinden": "Connect",
    "verbindung.trennen": "Disconnect",

    "phase.leer": "Empty",
    "phase.laden": "Charging",
    "phase.entladen": "Discharging",
    "phase.erhaltung": "Done · trickle",
    "phase.fertig": "Done",
    "phase.fehler": "Error",

    "live.titel": "Live view",
    "schacht": "Slot",
    "schacht.nr": "Slot {nr}",
    "geladen": "charged",
    "entladen": "discharged",
    "akku.keiner": "no battery",
    "akku.nichtZugeordnet": "no battery assigned",

    "fuss.leer": "No data received yet",
    "fuss.letzter": "Last record {sek} s ago",
    "fuss.belegt": "{n} of 10 slots in use",
    "fuss.info": "Info and license",
    "fuss.sprache": "Language",

    "kurven.schaechte": "Slots",
    "kurven.spannung": "Voltage",
    "kurven.strom": "Current",
    "kurven.messpunkt": "Measuring point (open circuit)",
    "kurven.leer": "There is no recording for this slot yet.",
    "kurven.spannungsverlauf": "Voltage over time",
    "kurven.stromverlauf": "Current over time",
    "kurven.laeuft": "running · {phase} · for {dauer}",
    "kurven.laufVom": "Run of {datum}",
    "kurven.offen": " · not finished",
    "kurven.messwerte": "Measurements",
    "kurven.leerlauf": "Open circuit",
    "kurven.laufzeit": "Run time",
    "kurven.akkuImSchacht": "Battery in this slot",
    "kurven.zuordnung": "Assignment",
    "kurven.ersterAkku": "Create a battery under “Batteries” first.",
    "kurven.akkuInfo": "{nenn} mAh rated · last measured: {gemessen}",
    "kurven.gemessenWert": "{mah} mAh ({prozent} %)",
    "kurven.nochNicht": "not yet",
    "kurven.csv": "Export CSV",
    "kurven.gespeichert": "Saved: {pfad}",
    "kurven.exportFehler": "Export failed: {fehler}",

    "akkus.titel": "Batteries",
    "akkus.anzahl.1": "1 battery",
    "akkus.anzahl": "{n} batteries",
    "akkus.neu": "Add battery",
    "akkus.name": "Name",
    "akkus.typ": "Type",
    "akkus.nenn": "Rated",
    "akkus.gemessen": "Measured",
    "akkus.zustand": "Health",
    "akkus.laeufe": "Runs",
    "akkus.zuletzt": "Last",
    "akkus.hinweis": "Measured = discharged capacity of the last complete run with CHK, CYC or ALV, in mAh.",
    "akkus.nichtGemessen": "not measured yet",
    "akkus.austauschen": " · replace",
    "akkus.kapazitaetJeLauf": "Measured capacity per run",
    "akkus.kapazitaetsverlauf": "Capacity over time, rated capacity {nenn} mAh",
    "akkus.abZwei": "Shown from two measurements",
    "akkus.letzteLaeufe": "Recent runs",
    "akkus.lauf": "{datum} · {programm} · slot {nr}",
    "akkus.laeuft": "running",
    "akkus.keineLaeufe": "No runs yet.",
    "akkus.loeschen": "Delete battery",
    "akkus.loeschenFrage": "Delete “{name}”? Its runs are kept but lose the assignment.",

    "dialog.titel": "Add battery",
    "dialog.name": "Name",
    "dialog.nameBeispiel": "e.g. Eneloop Pro 07",
    "dialog.typ": "Type",
    "dialog.typBeispiel": "e.g. NiMH AA",
    "dialog.nenn": "Rated capacity (mAh)",
    "dialog.abbrechen": "Cancel",
    "dialog.anlegen": "Add",

    "einst.verbindung": "Connection",
    "einst.schnittstelle": "Port",
    "einst.neuSuchen": "Search again",
    "einst.keine": "no port found",
    "einst.meldungen": "Notify me when a run is done or the charger reports an error",
    "einst.hinweis": "9600 baud, 8 data bits, no parity, 1 stop bit. The charger needs a null modem cable or a USB null modem adapter.",
    "einst.rohdaten": "Raw data",
    "einst.rohdatenUnter": "received bytes in hex, newest at the bottom",
    "einst.leeren": "Clear",

    "meldung.fertig": "Slot {nr} done",
    "meldung.fertigText": "{wer} · charged {geladen} · discharged {entladen}",
    "meldung.fehler": "Slot {nr}: error",
    "meldung.fehlerText": "{wer} · The charger reports an error.",

    "fehler.port_oeffnen": "Cannot open {0}: {1}",
    "fehler.abgebrochen": "Connection lost: {0}",
    "fehler.pflicht": "Name and rated capacity are required.",
    "fehler.schacht": "There is no slot {0}.",

    "info.titel": "Info",
    "info.fuer": "For the Voltcraft Charge Manager 2020",
    "info.kaffee": "If you want to support the project, I'd be glad of a coffee. CM2020 Lademonitor stays free of charge and free software.",
    "info.lizenz": "Free software under the GNU Affero General Public License, version 3 or later.",
    "info.quellcode": "Source code",
    "info.fehlerMelden": "Report a problem",
    "info.lizenzen": "Licenses",
    "info.zweck": "Intended use and notes",
    "info.zweck1.html": "<b>1. What CM2020 Lademonitor is for.</b> Showing, recording and evaluating the measurements that the Voltcraft Charge Manager 2020 sends over its serial port, and managing your own batteries.",
    "info.zweck2.html": "<b>2. What it does not do.</b> It does not control the charger: it starts and stops no programs and does not interfere with charging. Safe charging is the charger's job alone.",
    "info.zweck3.html": "<b>3. No safety monitoring.</b> Not developed or tested to warn of overheating, fire or faulty batteries. Please follow the instructions of the charger and battery makers and do not charge unattended.",
    "info.zweck4.html": "<b>4. Measurements without warranty.</b> The values come from the charger; the maker has not officially described the protocol. Deviations are possible; the display is not a calibrated measuring instrument.",
    "info.zweck5.html": "<b>5. Back up your data.</b> Batteries, runs and measurements are kept locally in a database in the app data folder. Please back it up regularly as well.",
    "info.zweck6.html": "<b>6. Open source and independent.</b> Provided free of charge and outside any business activity; the source code is public. Not a product of Conrad or Voltcraft and not affiliated with them.",
    "info.zweck7.html": "<b>7. Updates.</b> Fixes and security updates where possible. Please always use the latest version.",
    "info.zweck8.html": "<b>8. Contact.</b> Please report problems and security issues via GitHub Issues.",
    "info.sicherheit": "Report problems and security issues",
  },
};

let sprache = "de";

/** Der Text zum Schlüssel in der gewählten Sprache; fehlt er, der deutsche. */
function t(schluessel, werte = {}) {
  const text = TEXTE[sprache][schluessel] ?? TEXTE.de[schluessel] ?? schluessel;
  return text.replace(/\{(\w+)\}/g, (_, name) => String(werte[name] ?? ""));
}

/** Fehler aus dem Rust-Teil kommen als `code|wert|wert`. */
function fehlerText(fehler) {
  const [code, ...werte] = String(fehler).split("|");
  const schluessel = `fehler.${code}`;
  return TEXTE.de[schluessel] ? t(schluessel, { ...werte }) : String(fehler);
}

/** Setzt die festen Texte der Seite: data-t (Text), data-t-html (festes Markup), data-t-attr="attribut:schlüssel; …". */
function setzeTexte() {
  document.documentElement.lang = sprache;
  for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll("[data-t-html]")) e.innerHTML = t(e.dataset.tHtml);
  for (const e of document.querySelectorAll("[data-t-attr]")) {
    for (const paar of e.dataset.tAttr.split(";")) {
      const [attribut, schluessel] = paar.split(":").map((s) => s.trim());
      e.setAttribute(attribut, t(schluessel));
    }
  }
}
