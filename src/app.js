"use strict";

const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;

const phaseText = (phase) => t(`phase.${phase}`);
const VERLAUF_PUNKTE = 120;
const ROH_ZEILEN = 300;

const schaechte = Array.from({ length: 10 }, (_, i) => ({
  nr: i < 8 ? String(i + 1) : i === 8 ? "A" : "B",
  satz: null,
  ts: 0,
  laufId: null,
  akkuId: null,
  verlauf: [],
  karte: null,
}));

const zustand = {
  ansicht: "live",
  schacht: 0,
  lauf: null,
  werte: [],
  akkus: [],
  akkuGewaehlt: null,
  rohdaten: [],
  letzterEmpfang: 0,
  verbindung: { verbunden: false, neuerVersuch: false, port: "", fehler: null },
  wiedergabe: { aktiv: false, tempo: 1 },
  aufnahme: null,
  aufnahmeHinweis: null,
};

const $ = (id) => document.getElementById(id);

function el(tag, eigenschaften = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(eigenschaften)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  e.append(...kinder);
  return e;
}

function svg(tag, attribute = {}, text) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attribute)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

/* Formatierung */
const gebietsschema = () => (sprache === "en" ? "en-GB" : "de-DE");
const zahl = (x, stellen = 0) => x.toLocaleString(gebietsschema(), { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
const volt = (mv) => zahl(mv / 1000, 3);
const mah = (x) => (x > 0 ? `${zahl(x)} mAh` : "—");
const strom = (ma) => `${ma > 0 ? "+" : ma < 0 ? "−" : ""}${zahl(Math.abs(ma))} mA`;
const dauer = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")} h`;
const datum = (ts) => new Date(ts * 1000).toLocaleDateString(gebietsschema(), { day: "2-digit", month: "2-digit", year: "2-digit" });
const akkuName = (id) => zustand.akkus.find((a) => a.id === id)?.name ?? t("akku.nichtZugeordnet");

function zustandsKlasse(anteil) {
  if (anteil >= 0.8) return "zustand-gut";
  if (anteil >= 0.6) return "zustand-mittel";
  return "zustand-schlecht";
}

/* Ansichten */
function zeigeAnsicht(name) {
  zustand.ansicht = name;
  for (const knopf of document.querySelectorAll(".reiter button")) {
    if (knopf.dataset.ansicht === name) knopf.setAttribute("aria-current", "page");
    else knopf.removeAttribute("aria-current");
  }
  for (const bereich of document.querySelectorAll(".ansicht")) bereich.hidden = bereich.id !== name;
  $("info-knopf").setAttribute("aria-pressed", String(name === "info"));
  if (name === "kurven") ladeKurven();
  if (name === "akkus") ladeAkkus();
  if (name === "einstellungen") zeigeRohdaten();
}

/* Live */
function baueKarten() {
  const raster = $("raster");
  schaechte.forEach((s, i) => {
    const teile = {
      programm: el("span", { class: "chip" }, "—"),
      phase: el("div", { class: "phase phase-leer" }),
      spannung: el("span", {}, "—"),
      strom: el("div", { class: "strom" }, "—"),
      linie: svg("path", { fill: "none", "stroke-width": "2", "vector-effect": "non-scaling-stroke" }),
      geladen: el("b", {}, "—"),
      entladen: el("b", {}, "—"),
      akku: el("span"),
      zeit: el("span", { class: "mono" }, "—"),
      schacht: el("span"),
      geladenText: el("span"),
      entladenText: el("span"),
    };
    const linie = svg("svg", { viewBox: "0 0 200 44", preserveAspectRatio: "none", "aria-hidden": "true" });
    linie.append(teile.linie);
    const karte = el(
      "button",
      { type: "button", class: "schacht", onclick: () => oeffneSchacht(i) },
      el("div", { class: "oben" }, el("span", {}, teile.schacht, " ", el("b", {}, s.nr)), teile.programm),
      teile.phase,
      el("div", { class: "spannung" }, teile.spannung, el("small", {}, " V")),
      teile.strom,
      linie,
      el("div", { class: "kap" }, el("div", {}, teile.geladenText, teile.geladen), el("div", {}, teile.entladenText, teile.entladen)),
      el("div", { class: "unten" }, teile.akku, teile.zeit),
    );
    s.karte = { wurzel: karte, ...teile };
    raster.append(karte);
  });
}

function zeichneKarte(s) {
  const k = s.karte;
  const d = s.satz;
  const phase = d?.phase ?? "leer";
  const aktiv = phase !== "leer" || d?.akkuErkannt;
  k.programm.textContent = d?.programm ?? "—";
  k.phase.className = `phase phase-${phase}`;
  k.schacht.textContent = t("schacht");
  k.geladenText.textContent = t("geladen");
  k.entladenText.textContent = t("entladen");
  k.phase.textContent = d?.fehler ? t("phase.fehler") : phaseText(phase);
  k.wurzel.classList.toggle("fehlerhaft", Boolean(d?.fehler));
  k.spannung.textContent = aktiv ? volt(d.spannungMv) : "—";
  k.strom.textContent = aktiv ? strom(d.stromMa) : "—";
  k.geladen.textContent = d ? mah(d.geladenMah) : "—";
  k.entladen.textContent = d ? mah(d.entladenMah) : "—";
  k.akku.textContent = aktiv ? akkuName(s.akkuId) : t("akku.keiner");
  k.zeit.textContent = aktiv ? dauer(d.laufzeitMin) : "—";
  k.linie.setAttribute("stroke", `var(--${phase === "erhaltung" ? "fertig" : phase === "leer" ? "aus" : phase})`);
  k.linie.setAttribute("d", minilinie(s.verlauf));
}

function minilinie(werte) {
  if (werte.length < 2) return "M0,22 L200,22";
  const min = Math.min(...werte);
  const spanne = Math.max(...werte) - min || 1;
  return werte
    .map((w, i) => `${i ? "L" : "M"}${((i / (werte.length - 1)) * 200).toFixed(1)},${(40 - ((w - min) / spanne) * 36).toFixed(1)}`)
    .join(" ");
}

function zeichneFuss() {
  const belegt = schaechte.filter((s) => s.satz && (s.satz.phase !== "leer" || s.satz.akkuErkannt)).length;
  $("fuss-belegt").textContent = zustand.letzterEmpfang ? t("fuss.belegt", { n: belegt }) : "";
  const sek = Math.max(0, Math.round(Date.now() / 1000 - zustand.letzterEmpfang));
  $("fuss-letzter").textContent = zustand.letzterEmpfang ? t("fuss.letzter", { sek }) : t("fuss.leer");
}

function oeffneSchacht(i) {
  zustand.schacht = i;
  zustand.lauf = null;
  zeigeAnsicht("kurven");
}

/* Kurven */
function baueSchachtListe() {
  const liste = $("schacht-liste");
  liste.replaceChildren(
    ...schaechte.map((s, i) => {
      const phase = s.satz?.phase ?? "leer";
      return el(
        "button",
        { type: "button", "aria-pressed": String(i === zustand.schacht), onclick: () => oeffneSchacht(i) },
        el("span", { class: "nr" }, s.nr),
        el("span", { class: `phase phase-${phase}` }, phaseText(phase)),
      );
    }),
  );
}

async function ladeKurven() {
  baueSchachtListe();
  if (!zustand.akkus.length) zustand.akkus = await invoke("akkus");
  const s = schaechte[zustand.schacht];
  if (!zustand.lauf) {
    zustand.lauf = s.laufId ? await invoke("lauf", { id: s.laufId }) : await invoke("letzter_lauf", { schacht: zustand.schacht + 1 });
  }
  zustand.werte = zustand.lauf ? await invoke("messwerte", { laufId: zustand.lauf.id }) : [];
  zeichneKurven();
}

function zeichneKurven() {
  const s = schaechte[zustand.schacht];
  const lauf = zustand.lauf;
  const live = lauf && lauf.id === s.laufId;
  $("kurven-titel").textContent = `${t("schacht.nr", { nr: s.nr })}${lauf?.programm ? ` · ${lauf.programm}` : ""}`;
  $("kurven-unter").textContent = !lauf
    ? ""
    : live
      ? t("kurven.laeuft", { phase: phaseText(s.satz.phase), dauer: dauer(s.satz.laufzeitMin) })
      : t("kurven.laufVom", { datum: datum(lauf.start) }) + (lauf.ende ? "" : t("kurven.offen"));

  const leer = zustand.werte.length < 2;
  $("kurven-leer").hidden = !leer;
  $("diagramm-spannung").style.display = leer ? "none" : "";
  $("diagramm-strom").style.display = leer ? "none" : "";
  if (!leer) {
    zeichneVerlauf($("diagramm-spannung"), zustand.werte, {
      wert: (m) => m.spannungMv / 1000,
      farbe: "var(--laden)",
      beschriftung: (v) => zahl(v, 2),
      punkte: (m) => m.messpunkt && m.phase === "laden",
    });
    zeichneVerlauf($("diagramm-strom"), zustand.werte, {
      wert: (m) => m.stromMa / 1000,
      farbe: "var(--entladen)",
      beschriftung: (v) => `${zahl(v, 1)} A`,
      nulllinie: true,
      zeitachse: true,
    });
  }
  zeichneMesswerte(live ? s.satz : null);
  zeichneAkkuAuswahl();
}

/** 1, 2, 2,5 oder 5 mal einer Zehnerpotenz, mindestens so groß wie `roh`. */
function runderSchritt(roh) {
  const basis = 10 ** Math.floor(Math.log10(roh));
  return [1, 2, 2.5, 5, 10].map((f) => f * basis).find((s) => s >= roh);
}

/** Zeichnet einen Verlauf über die Zeit in eine SVG mit fester viewBox. */
function zeichneVerlauf(ziel, werte, opt) {
  const [, , breite, hoehe] = ziel.getAttribute("viewBox").split(" ").map(Number);
  const links = 50, rechts = breite - 10, oben = 10, unten = hoehe - (opt.zeitachse ? 30 : 20);
  const t0 = werte[0].ts, t1 = werte.at(-1).ts || t0 + 1;
  const ys = werte.map(opt.wert);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (opt.nulllinie) { min = Math.min(min, 0); max = Math.max(max, 0); }
  const schritt = runderSchritt((max - min) / 4 || Math.abs(max) / 10 || 1);
  min = Math.floor(min / schritt) * schritt;
  max = Math.max(Math.ceil(max / schritt) * schritt, min + schritt);
  const x = (ts) => links + ((ts - t0) / (t1 - t0 || 1)) * (rechts - links);
  const y = (v) => unten - ((v - min) / (max - min)) * (unten - oben);

  const teile = [];
  // Entladephasen hinterlegen
  let beginn = null;
  werte.forEach((m, i) => {
    const entlaedt = m.phase === "entladen";
    if (entlaedt && beginn === null) beginn = m.ts;
    if (beginn !== null && (!entlaedt || i === werte.length - 1)) {
      teile.push(svg("rect", { x: x(beginn), y: oben, width: Math.max(1, x(m.ts) - x(beginn)), height: unten - oben, fill: "var(--entladen)", opacity: "0.06" }));
      beginn = null;
    }
  });
  for (let v = min; v <= max + schritt / 1000; v += schritt) {
    teile.push(svg("line", { x1: links, x2: rechts, y1: y(v), y2: y(v), stroke: "var(--linie)" }));
    teile.push(svg("text", { x: links - 8, y: y(v) + 4, "text-anchor": "end", class: "achse" }, opt.beschriftung(v)));
  }
  if (opt.nulllinie) teile.push(svg("line", { x1: links, x2: rechts, y1: y(0), y2: y(0), stroke: "var(--linie-stark)" }));
  const pfad = werte.map((m, i) => `${i ? "L" : "M"}${x(m.ts).toFixed(1)},${y(opt.wert(m)).toFixed(1)}`).join(" ");
  teile.push(svg("path", { d: pfad, fill: "none", stroke: opt.farbe, "stroke-width": "2", "stroke-linejoin": "round" }));
  if (opt.punkte) {
    for (const m of werte.filter(opt.punkte)) {
      teile.push(svg("circle", { cx: x(m.ts), cy: y(opt.wert(m)), r: "3", fill: "var(--grund)", stroke: opt.farbe, "stroke-width": "1.5" }));
    }
  }
  if (opt.zeitachse) {
    const stunden = (t1 - t0) / 3600;
    const takt = [0.25, 0.5, 1, 2, 4, 8, 12, 24].find((s) => stunden / s <= 6) ?? 48;
    for (let h = 0; h <= stunden + 1e-9; h += takt) {
      const text = takt < 1 ? `${Math.round(h * 60)} min` : `${zahl(h)} h`;
      teile.push(svg("text", { x: x(t0 + h * 3600), y: hoehe - 8, "text-anchor": "middle", class: "achse" }, text));
    }
  }
  ziel.replaceChildren(...teile);
}

function zeichneMesswerte(d) {
  const w = zustand.werte.at(-1);
  const leerlauf = [...zustand.werte].reverse().find((m) => m.messpunkt && m.phase === "laden");
  const eintraege = [
    [t("kurven.spannung"), d ? `${volt(d.spannungMv)} V` : w ? `${volt(w.spannungMv)} V` : "—"],
    [t("kurven.strom"), d ? strom(d.stromMa) : w ? strom(w.stromMa) : "—"],
    [t("geladen"), mah(d?.geladenMah ?? zustand.lauf?.geladenMah ?? w?.geladenMah ?? 0)],
    [t("entladen"), mah(d?.entladenMah ?? zustand.lauf?.entladenMah ?? w?.entladenMah ?? 0)],
    [t("kurven.leerlauf"), leerlauf ? `${volt(leerlauf.spannungMv)} V` : "—"],
    [t("kurven.laufzeit"), d ? dauer(d.laufzeitMin) : w ? dauer(Math.round((w.ts - zustand.werte[0].ts) / 60)) : "—"],
  ];
  $("kurven-werte").replaceChildren(...eintraege.map(([name, wert]) => el("div", {}, el("dt", {}, name), el("dd", {}, wert))));
}

function zeichneAkkuAuswahl() {
  const s = schaechte[zustand.schacht];
  const aktuell = zustand.lauf?.akkuId ?? s.akkuId ?? null;
  const auswahl = $("akku-auswahl");
  auswahl.replaceChildren(
    el("option", { value: "" }, t("akku.keiner")),
    ...zustand.akkus.map((a) => el("option", { value: String(a.id) }, `${a.name}${a.typ ? ` · ${a.typ}` : ""}`)),
  );
  auswahl.value = aktuell ? String(aktuell) : "";
  const akku = zustand.akkus.find((a) => a.id === aktuell);
  const gemessen = akku?.gemessenMah
    ? t("kurven.gemessenWert", { mah: zahl(akku.gemessenMah), prozent: Math.round((akku.gemessenMah / akku.nennMah) * 100) })
    : t("kurven.nochNicht");
  $("akku-info").textContent = akku
    ? t("kurven.akkuInfo", { nenn: zahl(akku.nennMah), gemessen })
    : zustand.akkus.length ? "" : t("kurven.ersterAkku");
  $("csv-export").disabled = !zustand.lauf;
}

async function akkuZuordnen() {
  const akkuId = $("akku-auswahl").value ? Number($("akku-auswahl").value) : null;
  await invoke("akku_zuordnen", { schacht: zustand.schacht + 1, akkuId });
  schaechte[zustand.schacht].akkuId = akkuId;
  if (zustand.lauf) zustand.lauf.akkuId = akkuId;
  zeichneAkkuAuswahl();
  zeichneKarte(schaechte[zustand.schacht]);
}

async function exportieren() {
  try {
    const pfad = await invoke("lauf_exportieren", { laufId: zustand.lauf.id, englisch: sprache === "en" });
    $("export-hinweis").textContent = t("kurven.gespeichert", { pfad });
  } catch (e) {
    $("export-hinweis").textContent = t("kurven.exportFehler", { fehler: fehlerText(e) });
  }
}

/* Akkus */
async function ladeAkkus() {
  zustand.akkus = await invoke("akkus");
  const zeilen = zustand.akkus.map((a) => {
    const anteil = a.gemessenMah ? a.gemessenMah / a.nennMah : null;
    const zustandZelle = anteil === null
      ? el("span", { class: "leise" }, t("akkus.nichtGemessen"))
      : el("span", { class: zustandsKlasse(anteil) }, `${Math.round(anteil * 100)} %${anteil < 0.6 ? t("akkus.austauschen") : ""}`);
    const zeile = el(
      "tr",
      { "aria-selected": String(a.id === zustand.akkuGewaehlt), onclick: () => waehleAkku(a.id) },
      el("th", { scope: "row" }, a.name),
      el("td", {}, a.typ || "—"),
      el("td", { class: "zahl" }, zahl(a.nennMah)),
      el("td", { class: "zahl" }, a.gemessenMah ? zahl(a.gemessenMah) : "—"),
      el("td", {}, zustandZelle),
      el("td", { class: "zahl" }, String(a.laeufe)),
      el("td", { class: "zahl leise" }, a.zuletzt ? datum(a.zuletzt) : "—"),
    );
    return zeile;
  });
  $("akku-tabelle").replaceChildren(...zeilen);
  $("akku-anzahl").textContent = zustand.akkus.length === 1 ? t("akkus.anzahl.1") : t("akkus.anzahl", { n: zustand.akkus.length });
  if (!zustand.akkus.some((a) => a.id === zustand.akkuGewaehlt)) zustand.akkuGewaehlt = null;
  await zeichneAkkuDetail();
}

async function waehleAkku(id) {
  zustand.akkuGewaehlt = id;
  await ladeAkkus();
}

async function zeichneAkkuDetail() {
  const akku = zustand.akkus.find((a) => a.id === zustand.akkuGewaehlt);
  $("akku-detail").hidden = !akku;
  if (!akku) return;
  $("detail-name").textContent = akku.name;
  const laeufe = await invoke("laeufe_von_akku", { akkuId: akku.id });

  const messungen = laeufe
    .filter((l) => l.ende && ["CHK", "CYC", "ALV"].includes(l.programm) && l.entladenMah > 0)
    .reverse();
  zeichneKapazitaet(messungen, akku.nennMah);

  $("detail-laeufe").replaceChildren(
    ...laeufe.slice(0, 8).map((l) =>
      el(
        "li",
        {},
        el(
          "button",
          { type: "button", onclick: () => zeigeLauf(l) },
          el("span", {}, t("akkus.lauf", { datum: datum(l.start), programm: l.programm ?? "?", nr: schaechte[l.schacht - 1].nr })),
          el("span", { class: "mono" }, l.ende ? mah(l.entladenMah || l.geladenMah) : t("akkus.laeuft")),
        ),
      ),
    ),
  );
  if (!laeufe.length) $("detail-laeufe").append(el("li", { class: "leise" }, t("akkus.keineLaeufe")));
}

function zeichneKapazitaet(messungen, nenn) {
  const ziel = $("diagramm-kapazitaet");
  if (messungen.length < 2) {
    ziel.replaceChildren(svg("text", { x: 150, y: 80, "text-anchor": "middle", class: "achse" }, t("akkus.abZwei")));
    return;
  }
  const werte = messungen.map((l) => ({ ts: l.ende, phase: "", kap: l.entladenMah }));
  zeichneVerlauf(ziel, werte, { wert: (m) => m.kap, farbe: "var(--laden)", beschriftung: (v) => zahl(v), punkte: () => true });
  ziel.setAttribute("aria-label", t("akkus.kapazitaetsverlauf", { nenn: zahl(nenn) }));
}

function zeigeLauf(lauf) {
  zustand.schacht = lauf.schacht - 1;
  zustand.lauf = lauf;
  zeigeAnsicht("kurven");
}

function akkuDialogOeffnen() {
  $("akku-form").reset();
  $("akku-fehler").textContent = "";
  $("akku-dialog").showModal();
}

async function akkuAnlegen(ereignis) {
  ereignis.preventDefault();
  const daten = new FormData(ereignis.target);
  try {
    zustand.akkuGewaehlt = await invoke("akku_anlegen", {
      name: daten.get("name"),
      typ: daten.get("typ"),
      nennMah: Number(daten.get("nenn")),
    });
    $("akku-dialog").close();
    await ladeAkkus();
  } catch (e) {
    $("akku-fehler").textContent = fehlerText(e);
  }
}

async function akkuLoeschen() {
  const akku = zustand.akkus.find((a) => a.id === zustand.akkuGewaehlt);
  if (!akku || !confirm(t("akkus.loeschenFrage", { name: akku.name }))) return;
  await invoke("akku_loeschen", { id: akku.id });
  zustand.akkuGewaehlt = null;
  await ladeAkkus();
}

/* Einstellungen */
async function ladePorts() {
  const auswahl = $("port-auswahl");
  try {
    const ports = await invoke("ports");
    auswahl.replaceChildren(
      ...ports.map((p) => el("option", { value: p.name }, p.beschreibung ? `${p.name} · ${p.beschreibung}` : p.name)),
    );
    if (!ports.length) auswahl.append(el("option", { value: "" }, t("einst.keine")));
    const gemerkt = localStorage.getItem("port");
    if (gemerkt && ports.some((p) => p.name === gemerkt)) auswahl.value = gemerkt;
  } catch (e) {
    $("verbindung-fehler").textContent = fehlerText(e);
  }
}

let verbunden = false;

async function verbindenUmschalten() {
  $("verbindung-fehler").textContent = "";
  if (verbunden) {
    await invoke("trennen");
    return;
  }
  const port = $("port-auswahl").value;
  if (!port) return;
  try {
    await invoke("verbinden", { port });
    localStorage.setItem("port", port);
  } catch (e) {
    $("verbindung-fehler").textContent = fehlerText(e);
  }
}

function zeigeVerbindung(meldung) {
  zustand.verbindung = meldung;
  const { verbunden: an, neuerVersuch, port, fehler } = meldung;
  // Während des neuen Versuchs bleibt die Verbindung aus Sicht der Bedienung bestehen:
  // „Trennen“ beendet auch die Versuche.
  const { aktiv: wiedergabe, tempo } = zustand.wiedergabe;
  verbunden = an || neuerVersuch || wiedergabe;
  $("verbindung").classList.toggle("an", an);
  $("verbindung").classList.toggle("wartet", neuerVersuch);
  $("verbindung").classList.toggle("wiedergabe", wiedergabe);
  $("verbindung-text").textContent = wiedergabe
    ? t("wiedergabe.laeuft", { tempo })
    : t(an ? "verbindung.an" : neuerVersuch ? "verbindung.wartet" : "verbindung.aus", { port });
  $("verbinden").textContent = t(verbunden ? "verbindung.trennen" : "verbindung.verbinden");
  $("verbindung-fehler").textContent = fehler ? fehlerText(fehler) : "";
}

/* Aufnahme und Wiedergabe */
async function aufnahmeUmschalten() {
  try {
    if (zustand.aufnahme) {
      const pfad = await invoke("aufnahme_beenden");
      zustand.aufnahme = null;
      zustand.aufnahmeHinweis = pfad ? { schluessel: "aufnahme.gespeichert", pfad } : null;
    } else {
      const jetzt = new Date();
      const zwei = (n) => String(n).padStart(2, "0");
      const name = `CM2020_Rohdaten_${jetzt.getFullYear()}-${zwei(jetzt.getMonth() + 1)}-${zwei(jetzt.getDate())}_${zwei(jetzt.getHours())}-${zwei(jetzt.getMinutes())}-${zwei(jetzt.getSeconds())}`;
      zustand.aufnahme = await invoke("aufnahme_starten", { name });
      zustand.aufnahmeHinweis = { schluessel: "aufnahme.laeuft", pfad: zustand.aufnahme };
    }
  } catch (e) {
    zustand.aufnahmeHinweis = { text: fehlerText(e) };
  }
  zeigeAufnahme();
}

async function wiedergabeStarten(datei) {
  if (!datei) return;
  try {
    await invoke("wiedergabe_starten", { inhalt: await datei.text(), tempo: Number($("tempo").value) });
  } catch (e) {
    zustand.aufnahmeHinweis = { text: fehlerText(e) };
    zeigeAufnahme();
  }
}

/** Beginn und Ende einer Wiedergabe: Schächte leeren, Akkus und Ansicht neu laden. */
async function wiedergabeGemeldet({ aktiv, tempo }) {
  zustand.wiedergabe = { aktiv, tempo };
  for (const s of schaechte) Object.assign(s, { satz: null, ts: 0, laufId: null, akkuId: null, verlauf: [] });
  zustand.letzterEmpfang = 0;
  zustand.lauf = null;
  zustand.aufnahmeHinweis = aktiv ? { schluessel: "wiedergabe.status", tempo } : { schluessel: "wiedergabe.ende" };
  zustand.akkus = await invoke("akkus");
  schaechte.forEach(zeichneKarte);
  zeichneFuss();
  zeigeVerbindung(zustand.verbindung);
  zeigeAufnahme();
  zeigeAnsicht(zustand.ansicht);
}

function zeigeAufnahme() {
  $("aufnahme").textContent = t(zustand.aufnahme ? "aufnahme.beenden" : "aufnahme.starten");
  $("aufnahme").classList.toggle("primaer", Boolean(zustand.aufnahme));
  const h = zustand.aufnahmeHinweis;
  $("aufnahme-status").textContent = !h ? "" : h.text ?? t(h.schluessel, h);
}

function zeigeRohdaten() {
  const pre = $("rohdaten");
  const unten = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 4;
  pre.textContent = zustand.rohdaten.join("\n");
  if (unten) pre.scrollTop = pre.scrollHeight;
}

/* Meldungen */
const meldungenAn = () => localStorage.getItem("meldungen") !== "aus";

async function melden(titel, text) {
  if (!meldungenAn()) return;
  const { isPermissionGranted, requestPermission, sendNotification } = window.__TAURI__.notification;
  if (!(await isPermissionGranted()) && (await requestPermission()) !== "granted") return;
  sendNotification({ title: titel, body: text });
}

/** Meldet das Ende eines Laufs und neue Gerätefehler, nicht den Zustand beim Programmstart. */
function meldeWechsel(s, vorher, d) {
  if (!vorher) return;
  const wer = s.akkuId ? akkuName(s.akkuId) : d.programm ?? "";
  if (["laden", "entladen"].includes(vorher.phase) && ["fertig", "erhaltung"].includes(d.phase)) {
    melden(t("meldung.fertig", { nr: s.nr }), t("meldung.fertigText", { wer, geladen: mah(d.geladenMah), entladen: mah(d.entladenMah) }));
  }
  if (d.fehler && !vorher.fehler) melden(t("meldung.fehler", { nr: s.nr }), t("meldung.fehlerText", { wer }));
}

/* Ereignisse vom Gerät */
function datensatzEmpfangen({ datensatz, ts, laufId, akkuId }) {
  const s = schaechte[datensatz.schacht - 1];
  const vorher = s.satz;
  s.satz = datensatz;
  s.ts = ts;
  s.laufId = laufId;
  s.akkuId = akkuId;
  if (laufId) {
    s.verlauf.push(datensatz.spannungMv);
    if (s.verlauf.length > VERLAUF_PUNKTE) s.verlauf.shift();
  }
  zustand.letzterEmpfang = ts;
  meldeWechsel(s, vorher, datensatz);
  zeichneKarte(s);
  zeichneFuss();

  if (zustand.ansicht !== "kurven") return;
  baueSchachtListe();
  if (datensatz.schacht - 1 !== zustand.schacht) return;
  if (laufId && zustand.lauf?.id === laufId) {
    zustand.werte.push({
      ts,
      phase: datensatz.phase,
      spannungMv: datensatz.spannungMv,
      stromMa: datensatz.stromMa,
      geladenMah: datensatz.geladenMah,
      entladenMah: datensatz.entladenMah,
      messpunkt: datensatz.messpunkt,
    });
    zeichneKurven();
  } else if (laufId && zustand.lauf?.id !== laufId && (!zustand.lauf || !zustand.lauf.ende)) {
    zustand.lauf = null; // neuer Lauf im angezeigten Schacht
    ladeKurven();
  } else if (!laufId && zustand.lauf && !zustand.lauf.ende) {
    invoke("lauf", { id: zustand.lauf.id }).then((lauf) => { zustand.lauf = lauf; zeichneKurven(); });
  } else {
    zeichneMesswerte(laufId ? datensatz : null);
  }
}

function rohdatenEmpfangen(hex) {
  const zeit = new Date().toLocaleTimeString(gebietsschema());
  zustand.rohdaten.push(`${zeit}  ${hex}`);
  if (zustand.rohdaten.length > ROH_ZEILEN) zustand.rohdaten.shift();
  if (zustand.ansicht === "einstellungen") zeigeRohdaten();
}

/* Sprache */
function waehleSprache(neu) {
  sprache = neu;
  localStorage.setItem("sprache", neu);
  for (const knopf of document.querySelectorAll(".sprachen button")) {
    knopf.setAttribute("aria-pressed", String(knopf.dataset.sprache === neu));
  }
  setzeTexte();
  schaechte.forEach(zeichneKarte);
  zeichneFuss();
  zeigeVerbindung(zustand.verbindung);
  zeigeAufnahme();
  zeigeAnsicht(zustand.ansicht);
}

/* Start */
async function start() {
  baueKarten();
  waehleSprache(localStorage.getItem("sprache") ?? (navigator.language.toLowerCase().startsWith("de") ? "de" : "en"));
  for (const knopf of document.querySelectorAll(".sprachen button")) {
    knopf.addEventListener("click", () => waehleSprache(knopf.dataset.sprache));
  }
  for (const knopf of document.querySelectorAll(".reiter button")) {
    knopf.addEventListener("click", () => zeigeAnsicht(knopf.dataset.ansicht));
  }
  $("akku-auswahl").addEventListener("change", akkuZuordnen);
  $("csv-export").addEventListener("click", exportieren);
  $("akku-neu").addEventListener("click", akkuDialogOeffnen);
  $("akku-abbrechen").addEventListener("click", () => $("akku-dialog").close());
  $("akku-form").addEventListener("submit", akkuAnlegen);
  $("akku-loeschen").addEventListener("click", akkuLoeschen);
  $("ports-neu").addEventListener("click", ladePorts);
  $("verbinden").addEventListener("click", verbindenUmschalten);
  $("meldungen-an").checked = meldungenAn();
  $("meldungen-an").addEventListener("change", (e) => localStorage.setItem("meldungen", e.target.checked ? "an" : "aus"));
  $("roh-leeren").addEventListener("click", () => { zustand.rohdaten = []; zeigeRohdaten(); });
  $("aufnahme").addEventListener("click", aufnahmeUmschalten);
  $("wiedergabe").addEventListener("click", () => $("wiedergabe-datei").click());
  $("wiedergabe-datei").addEventListener("change", (e) => {
    wiedergabeStarten(e.target.files[0]);
    e.target.value = "";
  });
  $("info-knopf").addEventListener("click", () => zeigeAnsicht(zustand.ansicht === "info" ? "live" : "info"));
  // Links öffnen im Standardbrowser, nicht im Programmfenster
  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href^="http"]');
    if (!link) return;
    e.preventDefault();
    window.__TAURI__.opener.openUrl(link.href);
  });
  $("version").textContent = await window.__TAURI__.app.getVersion();

  await listen("datensatz", (e) => datensatzEmpfangen(e.payload));
  await listen("rohdaten", (e) => rohdatenEmpfangen(e.payload));
  await listen("verbindung", (e) => zeigeVerbindung(e.payload));
  await listen("wiedergabe", (e) => wiedergabeGemeldet(e.payload));
  setInterval(zeichneFuss, 1000);

  zustand.akkus = await invoke("akkus");
  await ladePorts();
  const gemerkt = localStorage.getItem("port");
  if (gemerkt && $("port-auswahl").value === gemerkt) verbindenUmschalten();
  else zeigeAnsicht("einstellungen");
}

start();
