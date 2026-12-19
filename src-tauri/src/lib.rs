mod monitor;
mod protokoll;
mod rohdaten;
mod speicher;

use serde::Serialize;
use tauri::{AppHandle, Manager, State};

use monitor::{jetzt, Monitor, Zustand};
use speicher::{Akku, Lauf, Messwert, Speicher};

type Ergebnis<T> = Result<T, String>;

fn fehler(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[derive(Serialize)]
struct Port {
    name: String,
    beschreibung: String,
}

#[tauri::command]
fn ports() -> Ergebnis<Vec<Port>> {
    let liste = serialport::available_ports().map_err(fehler)?;
    Ok(liste
        .into_iter()
        // Auf dem Mac ist /dev/cu.* die richtige Seite des Ports, tty.* blockiert beim Öffnen.
        .filter(|p| !p.port_name.starts_with("/dev/tty."))
        .map(|p| {
            let beschreibung = match p.port_type {
                serialport::SerialPortType::UsbPort(usb) => usb.product.unwrap_or_else(|| "USB-Seriell".into()),
                _ => String::new(),
            };
            Port { name: p.port_name, beschreibung }
        })
        .collect())
}

#[tauri::command]
fn verbinden(port: String, app: AppHandle, zustand: State<Zustand>) -> Ergebnis<()> {
    zustand.verbinden(&port, app)
}

#[tauri::command]
fn trennen(zustand: State<Zustand>) {
    zustand.trennen();
}

#[tauri::command]
fn akkus(zustand: State<Zustand>) -> Ergebnis<Vec<Akku>> {
    zustand.monitor.lock().unwrap().speicher.akkus().map_err(fehler)
}

#[tauri::command]
fn akku_anlegen(name: String, typ: String, nenn_mah: i64, zustand: State<Zustand>) -> Ergebnis<i64> {
    let name = name.trim();
    if name.is_empty() || nenn_mah <= 0 {
        return Err("pflicht".into());
    }
    let monitor = zustand.monitor.lock().unwrap();
    monitor.speicher.akku_anlegen(name, typ.trim(), nenn_mah, jetzt()).map_err(fehler)
}

#[tauri::command]
fn akku_loeschen(id: i64, zustand: State<Zustand>) -> Ergebnis<()> {
    zustand.monitor.lock().unwrap().speicher.akku_loeschen(id).map_err(fehler)
}

#[tauri::command]
fn akku_zuordnen(schacht: u8, akku_id: Option<i64>, zustand: State<Zustand>) -> Ergebnis<()> {
    if !(1..=protokoll::SCHACHT_ANZAHL as u8).contains(&schacht) {
        return Err(format!("schacht|{schacht}"));
    }
    zustand.monitor.lock().unwrap().akku_zuordnen(schacht, akku_id).map_err(fehler)
}

#[tauri::command]
fn laeufe_von_akku(akku_id: i64, zustand: State<Zustand>) -> Ergebnis<Vec<Lauf>> {
    zustand.monitor.lock().unwrap().speicher.laeufe_von_akku(akku_id).map_err(fehler)
}

#[tauri::command]
fn letzter_lauf(schacht: i64, zustand: State<Zustand>) -> Ergebnis<Option<Lauf>> {
    zustand.monitor.lock().unwrap().speicher.letzter_lauf(schacht).map_err(fehler)
}

#[tauri::command]
fn lauf(id: i64, zustand: State<Zustand>) -> Ergebnis<Option<Lauf>> {
    zustand.monitor.lock().unwrap().speicher.lauf(id).map_err(fehler)
}

#[tauri::command]
fn messwerte(lauf_id: i64, zustand: State<Zustand>) -> Ergebnis<Vec<Messwert>> {
    zustand.monitor.lock().unwrap().speicher.messwerte(lauf_id).map_err(fehler)
}

/// Schreibt den Lauf als CSV in den Download-Ordner und gibt den Pfad zurück.
/// Deutsch mit Semikolon und Dezimalkomma, Englisch mit Komma und Dezimalpunkt.
#[tauri::command]
fn lauf_exportieren(lauf_id: i64, englisch: bool, app: AppHandle, zustand: State<Zustand>) -> Ergebnis<String> {
    let csv = zustand.monitor.lock().unwrap().speicher.lauf_csv(lauf_id, englisch).map_err(fehler)?;
    let name = if englisch { format!("CM2020_Run_{lauf_id}.csv") } else { format!("CM2020_Lauf_{lauf_id}.csv") };
    let pfad = app.path().download_dir().map_err(fehler)?.join(name);
    std::fs::write(&pfad, csv).map_err(fehler)?;
    Ok(pfad.display().to_string())
}

/// Beginnt eine Aufnahme der Rohdaten im Download-Ordner. `name` kommt von der Oberfläche
/// (mit Ortszeit); alles außer Buchstaben, Ziffern, `-`, `_` und `.` wird ersetzt.
#[tauri::command]
fn aufnahme_starten(name: String, app: AppHandle, zustand: State<Zustand>) -> Ergebnis<String> {
    let name: String = name.chars().map(|z| if z.is_ascii_alphanumeric() || "-_.".contains(z) { z } else { '_' }).collect();
    let pfad = app.path().download_dir().map_err(fehler)?.join(format!("{name}.txt"));
    zustand.aufnahme_starten(pfad.clone())?;
    Ok(pfad.display().to_string())
}

#[tauri::command]
fn aufnahme_beenden(zustand: State<Zustand>) -> Option<String> {
    zustand.aufnahme_beenden().map(|p| p.display().to_string())
}

/// Spielt eine Aufnahme ab; `inhalt` ist der Text der Datei.
#[tauri::command]
fn wiedergabe_starten(inhalt: String, tempo: u32, app: AppHandle, zustand: State<Zustand>) -> Ergebnis<()> {
    let bloecke = rohdaten::lesen(&inhalt)?;
    zustand.wiedergabe(bloecke, tempo.clamp(1, 600), app)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let ordner = app.path().app_data_dir()?;
            std::fs::create_dir_all(&ordner)?;
            let speicher = Speicher::oeffnen(&ordner.join("lademonitor.sqlite"))?;
            app.manage(Zustand::neu(Monitor::neu(speicher)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ports,
            verbinden,
            trennen,
            akkus,
            akku_anlegen,
            akku_loeschen,
            akku_zuordnen,
            laeufe_von_akku,
            letzter_lauf,
            lauf,
            messwerte,
            lauf_exportieren,
            aufnahme_starten,
            aufnahme_beenden,
            wiedergabe_starten
        ])
        .run(tauri::generate_context!())
        .expect("Fehler beim Start des Lademonitors");
}
