//! Verbindung zum Ladegerät und Zuordnung der Datensätze zu Läufen.

use std::io::{ErrorKind, Read};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use serialport::{DataBits, FlowControl, Parity, StopBits};
use tauri::{AppHandle, Emitter, Manager};

use crate::protokoll::{Datensatz, Phase, Synchronisierer, SCHACHT_ANZAHL};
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
    leser: Mutex<Option<(Arc<AtomicBool>, JoinHandle<()>)>>,
}

impl Zustand {
    pub fn neu(monitor: Monitor) -> Self {
        Self { monitor: Mutex::new(monitor), leser: Mutex::new(None) }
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

fn hex(daten: &[u8]) -> String {
    daten.iter().map(|b| format!("{b:02X}")).collect::<Vec<_>>().join(" ")
}
