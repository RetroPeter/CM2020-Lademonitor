//! Verbindung zum Ladegerät und Zuordnung der Datensätze zu Läufen.

use std::io::ErrorKind;
use std::sync::atomic::{AtomicBool, Ordering};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use serialport::{DataBits, FlowControl, Parity, StopBits};
use tauri::{AppHandle, Emitter, Manager};

use crate::protokoll::{Datensatz, Phase, Synchronisierer, SCHACHT_ANZAHL};
use crate::rohdaten::{hex, Aufnahme, Block};
use crate::speicher::Speicher;

pub const BAUDRATE: u32 = 9600;

pub fn jetzt() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs() as i64)
}

/// Was die Oberfläche zu jedem Datensatz erfährt.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SchachtMeldung {
    pub datensatz: Datensatz,
    pub ts: i64,
    pub lauf_id: Option<i64>,
    pub akku_id: Option<i64>,
}

#[derive(Default, Clone, Copy)]
struct Schacht {
    lauf: Option<i64>,
    akku: Option<i64>,
}

pub struct Monitor {
    pub speicher: Speicher,
    schaechte: [Schacht; SCHACHT_ANZAHL],
}

impl Monitor {
    pub fn neu(speicher: Speicher) -> Self {
        Self { speicher, schaechte: [Schacht::default(); SCHACHT_ANZAHL] }
    }

    /// Startet, füllt und beendet Läufe anhand der Phase.
    fn verarbeiten(&mut self, d: Datensatz, ts: i64) -> rusqlite::Result<SchachtMeldung> {
        let s = &mut self.schaechte[usize::from(d.schacht) - 1];
        if d.phase.aktiv() {
            let lauf = match s.lauf {
                Some(id) => id,
                None => {
                    let id = self.speicher.lauf_starten(d.schacht, d.programm, s.akku, ts)?;
                    s.lauf = Some(id);
                    id
                }
            };
            self.speicher.messwert(lauf, ts, &d)?;
        } else if let Some(lauf) = s.lauf.take() {
            self.speicher.lauf_beenden(lauf, ts, &d)?;
        }
        if d.phase == Phase::Leer && !d.akku_erkannt {
            s.akku = None;
        }
        Ok(SchachtMeldung { lauf_id: s.lauf, akku_id: s.akku, datensatz: d, ts })
    }

    /// Ordnet den Akku dem Schacht zu, dem laufenden und allen folgenden Läufen,
    /// bis der Akku entnommen wird. Ohne laufenden Lauf bekommt ihn der letzte.
    pub fn akku_zuordnen(&mut self, schacht: u8, akku: Option<i64>) -> rusqlite::Result<()> {
        let s = &mut self.schaechte[usize::from(schacht) - 1];
        s.akku = akku;
        let lauf = match s.lauf {
            Some(id) => Some(id),
            None => self.speicher.letzter_lauf(i64::from(schacht))?.map(|l| l.id),
        };
        if let Some(id) = lauf {
            self.speicher.lauf_akku_setzen(id, akku)?;
        }
        Ok(())
    }
}

/// Fehler gehen als `kennung|wert|…` an die Oberfläche, die sie übersetzt (texte.js, „fehler.*“).
pub struct Zustand {
    pub monitor: Mutex<Monitor>,
    /// Lesefaden der Verbindung oder der Wiedergabe, mit seinem Stoppsignal.
    leser: Mutex<Option<(Arc<AtomicBool>, JoinHandle<()>)>>,
    aufnahme: Mutex<Option<Aufnahme>>,
    /// Der echte Monitor, solange eine Wiedergabe in eine Datenbank im Arbeitsspeicher schreibt.
    pausiert: Mutex<Option<Monitor>>,
}

impl Zustand {
    pub fn neu(monitor: Monitor) -> Self {
        Self { monitor: Mutex::new(monitor), leser: Mutex::new(None), aufnahme: Mutex::new(None), pausiert: Mutex::new(None) }
    }

    pub fn aufnahme_starten(&self, pfad: PathBuf) -> Result<(), String> {
        let aufnahme = Aufnahme::neu(pfad).map_err(|e| format!("aufnahme_datei|{e}"))?;
        *self.aufnahme.lock().unwrap() = Some(aufnahme);
        Ok(())
    }

    /// Beendet die Aufnahme und gibt ihren Pfad zurück.
    pub fn aufnahme_beenden(&self) -> Option<PathBuf> {
        self.aufnahme.lock().unwrap().take().map(|a| a.pfad)
    }

    fn aufzeichnen(&self, roh: &[u8]) {
        if let Some(aufnahme) = self.aufnahme.lock().unwrap().as_mut() {
            if let Err(e) = aufnahme.schreiben(roh) {
                eprintln!("Aufnahme: {e}");
            }
        }
    }

    /// Spielt eine Aufnahme ab, als wäre das Gerät angeschlossen. Läufe und Messwerte gehen
    /// in eine Datenbank im Arbeitsspeicher; danach ist der echte Stand wieder da.
    pub fn wiedergabe(&self, bloecke: Vec<Block>, tempo: u32, app: AppHandle) -> Result<(), String> {
        self.trennen();
        let leer = Monitor::neu(Speicher::im_speicher().map_err(|e| e.to_string())?);
        let echt = std::mem::replace(&mut *self.monitor.lock().unwrap(), leer);
        *self.pausiert.lock().unwrap() = Some(echt);
        let stopp = Arc::new(AtomicBool::new(false));
        let signal = stopp.clone();
        let faden = thread::spawn(move || abspielen(bloecke, tempo, signal, app));
        *self.leser.lock().unwrap() = Some((stopp, faden));
        Ok(())
    }

    fn wiedergabe_beenden(&self) {
        if let Some(echt) = self.pausiert.lock().unwrap().take() {
            *self.monitor.lock().unwrap() = echt;
        }
    }

    pub fn verbinden(&self, port: &str, app: AppHandle) -> Result<(), String> {
        self.trennen();
        let verbindung = oeffnen(port)?;
        let stopp = Arc::new(AtomicBool::new(false));
        let signal = stopp.clone();
        let name = port.to_owned();
        let faden = thread::spawn(move || betreiben(verbindung, signal, app, name));
        *self.leser.lock().unwrap() = Some((stopp, faden));
        Ok(())
    }

    /// Wartet, bis der Lesefaden den Port freigegeben hat (höchstens ein Timeout).
    pub fn trennen(&self) {
        if let Some((stopp, faden)) = self.leser.lock().unwrap().take() {
            stopp.store(true, Ordering::Relaxed);
            let _ = faden.join();
        }
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct VerbindungsMeldung {
    verbunden: bool,
    /// Die Verbindung ist abgebrochen und wird gleich neu versucht.
    neuer_versuch: bool,
    port: String,
    fehler: Option<String>,
}

/// Abstand der Versuche, eine abgebrochene Verbindung wieder zu öffnen.
const NEUER_VERSUCH: Duration = Duration::from_secs(3);

fn oeffnen(port: &str) -> Result<Box<dyn serialport::SerialPort>, String> {
    let mut verbindung = serialport::new(port, BAUDRATE)
        .data_bits(DataBits::Eight)
        .parity(Parity::None)
        .stop_bits(StopBits::One)
        .flow_control(FlowControl::None)
        .timeout(Duration::from_millis(500))
        .open()
        .map_err(|e| format!("port_oeffnen|{port}|{e}"))?;
    // Das Gerät erwartet DTR, sonst sendet es nicht.
    verbindung
        .write_data_terminal_ready(true)
        .map_err(|e| format!("port_oeffnen|{port}|{e}"))?;
    Ok(verbindung)
}

/// Liest, bis getrennt wird. Bricht die Verbindung ab (Adapter gezogen, Ruhezustand),
/// wird der Port alle paar Sekunden neu geöffnet; laufende Läufe gehen danach weiter.
fn betreiben(mut verbindung: Box<dyn serialport::SerialPort>, stopp: Arc<AtomicBool>, app: AppHandle, port: String) {
    let melden = |verbunden: bool, neuer_versuch: bool, fehler: Option<String>| {
        let _ = app.emit("verbindung", VerbindungsMeldung { verbunden, neuer_versuch, port: port.clone(), fehler });
    };
    loop {
        melden(true, false, None);
        let Some(fehler) = lesen(verbindung.as_mut(), &stopp, &app) else {
            melden(false, false, None);
            return;
        };
        melden(false, true, Some(fehler));
        verbindung = loop {
            if warten(&stopp, NEUER_VERSUCH) {
                melden(false, false, None);
                return;
            }
            if let Ok(neu) = oeffnen(&port) {
                break neu;
            }
        };
    }
}

/// Wartet die Dauer ab. True, wenn in der Zeit getrennt wurde.
fn warten(stopp: &AtomicBool, dauer: Duration) -> bool {
    let schritt = Duration::from_millis(100);
    let mut gewartet = Duration::ZERO;
    while gewartet < dauer {
        if stopp.load(Ordering::Relaxed) {
            return true;
        }
        thread::sleep(schritt);
        gewartet += schritt;
    }
    stopp.load(Ordering::Relaxed)
}

/// Liest Datensätze, bis getrennt wird (`None`) oder die Verbindung abbricht (Fehler).
fn lesen(verbindung: &mut dyn serialport::SerialPort, stopp: &AtomicBool, app: &AppHandle) -> Option<String> {
    let mut sync = Synchronisierer::default();
    let mut puffer = [0u8; 256];
    while !stopp.load(Ordering::Relaxed) {
        let n = match verbindung.read(&mut puffer) {
            Ok(n) => n,
            Err(e) if e.kind() == ErrorKind::TimedOut => continue,
            Err(e) => return Some(format!("abgebrochen|{e}")),
        };
        app.state::<Zustand>().aufzeichnen(&puffer[..n]);
        verarbeiten_roh(app, &mut sync, &puffer[..n]);
    }
    None
}

/// Rohdaten an die Oberfläche geben, in Datensätze zerlegen und aufzeichnen.
fn verarbeiten_roh(app: &AppHandle, sync: &mut Synchronisierer, roh: &[u8]) {
    if roh.is_empty() {
        return;
    }
    let _ = app.emit("rohdaten", hex(roh));
    let zustand = app.state::<Zustand>();
    let ts = jetzt();
    for satz in sync.einspeisen(roh) {
        let ergebnis = zustand.monitor.lock().unwrap().verarbeiten(satz, ts);
        match ergebnis {
            Ok(meldung) => {
                let _ = app.emit("datensatz", meldung);
            }
            Err(e) => eprintln!("Datenbankfehler: {e}"),
        }
    }
}

#[derive(Clone, Serialize)]
struct WiedergabeMeldung {
    aktiv: bool,
    tempo: u32,
}

/// Gibt die Blöcke im Takt der Aufnahme weiter, `tempo`-fach beschleunigt.
fn abspielen(bloecke: Vec<Block>, tempo: u32, stopp: Arc<AtomicBool>, app: AppHandle) {
    let _ = app.emit("wiedergabe", WiedergabeMeldung { aktiv: true, tempo });
    let mut sync = Synchronisierer::default();
    let mut vorher = 0;
    for (ms, roh) in bloecke {
        let pause = Duration::from_millis(ms.saturating_sub(vorher) / u64::from(tempo));
        vorher = ms;
        if warten(&stopp, pause) {
            break;
        }
        verarbeiten_roh(&app, &mut sync, &roh);
    }
    app.state::<Zustand>().wiedergabe_beenden();
    let _ = app.emit("wiedergabe", WiedergabeMeldung { aktiv: false, tempo });
}
