//! Lokale Datenbank: Akkus, Läufe und Messwerte.

use std::path::Path;

use rusqlite::{params, Connection, Result};
use serde::Serialize;

use crate::protokoll::Datensatz;

const SCHEMA: &str = "
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS akkus (
    id        INTEGER PRIMARY KEY,
    name      TEXT    NOT NULL,
    typ       TEXT    NOT NULL DEFAULT '',
    nenn_mah  INTEGER NOT NULL,
    angelegt  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS laeufe (
    id           INTEGER PRIMARY KEY,
    schacht      INTEGER NOT NULL,
    akku_id      INTEGER REFERENCES akkus(id) ON DELETE SET NULL,
    programm     TEXT,
    start        INTEGER NOT NULL,
    ende         INTEGER,
    geladen_mah  REAL    NOT NULL DEFAULT 0,
    entladen_mah REAL    NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS messwerte (
    lauf_id      INTEGER NOT NULL REFERENCES laeufe(id) ON DELETE CASCADE,
    ts           INTEGER NOT NULL,
    phase        TEXT    NOT NULL,
    spannung_mv  INTEGER NOT NULL,
    strom_ma     INTEGER NOT NULL,
    geladen_mah  REAL    NOT NULL,
    entladen_mah REAL    NOT NULL,
    messpunkt    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS messwerte_lauf ON messwerte(lauf_id, ts);
";

/// Programme, deren Entladung die Kapazität eines Akkus misst.
const MESS_PROGRAMME: &str = "('CHK','CYC','ALV')";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Akku {
    pub id: i64,
    pub name: String,
    pub typ: String,
    pub nenn_mah: i64,
    pub gemessen_mah: Option<f64>,
    pub laeufe: i64,
    pub zuletzt: Option<i64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Lauf {
    pub id: i64,
    pub schacht: i64,
    pub akku_id: Option<i64>,
    pub programm: Option<String>,
    pub start: i64,
    pub ende: Option<i64>,
    pub geladen_mah: f64,
    pub entladen_mah: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Messwert {
    pub ts: i64,
    pub phase: String,
    pub spannung_mv: i64,
    pub strom_ma: i64,
    pub geladen_mah: f64,
    pub entladen_mah: f64,
    pub messpunkt: bool,
}

pub struct Speicher {
    db: Connection,
}

impl Speicher {
    pub fn oeffnen(pfad: &Path) -> Result<Self> {
        let db = Connection::open(pfad)?;
        db.execute_batch(SCHEMA)?;
        Ok(Self { db })
    }

    /// Eine leere Datenbank im Arbeitsspeicher, für die Wiedergabe einer Aufnahme.
    pub fn im_speicher() -> Result<Self> {
        let db = Connection::open_in_memory()?;
        db.execute_batch(SCHEMA)?;
        Ok(Self { db })
    }

    pub fn lauf_starten(&self, schacht: u8, programm: Option<&str>, akku: Option<i64>, ts: i64) -> Result<i64> {
        self.db.execute(
            "INSERT INTO laeufe (schacht, akku_id, programm, start) VALUES (?1, ?2, ?3, ?4)",
            params![schacht, akku, programm, ts],
        )?;
        Ok(self.db.last_insert_rowid())
    }

    pub fn messwert(&self, lauf: i64, ts: i64, d: &Datensatz) -> Result<()> {
        self.db.execute(
            "INSERT INTO messwerte VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                lauf,
                ts,
                d.phase.als_text(),
                d.spannung_mv,
                d.strom_ma,
                d.geladen_mah,
                d.entladen_mah,
                d.messpunkt
            ],
        )?;
        Ok(())
    }

    pub fn lauf_beenden(&self, lauf: i64, ts: i64, d: &Datensatz) -> Result<()> {
        self.db.execute(
            "UPDATE laeufe SET ende = ?2, geladen_mah = ?3, entladen_mah = ?4 WHERE id = ?1",
            params![lauf, ts, d.geladen_mah, d.entladen_mah],
        )?;
        Ok(())
    }

    pub fn lauf_akku_setzen(&self, lauf: i64, akku: Option<i64>) -> Result<()> {
        self.db.execute("UPDATE laeufe SET akku_id = ?2 WHERE id = ?1", params![lauf, akku])?;
        Ok(())
    }

    pub fn akku_anlegen(&self, name: &str, typ: &str, nenn_mah: i64, ts: i64) -> Result<i64> {
        self.db.execute(
            "INSERT INTO akkus (name, typ, nenn_mah, angelegt) VALUES (?1, ?2, ?3, ?4)",
            params![name, typ, nenn_mah, ts],
        )?;
        Ok(self.db.last_insert_rowid())
    }

    pub fn akku_loeschen(&self, id: i64) -> Result<()> {
        self.db.execute("DELETE FROM akkus WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn akkus(&self) -> Result<Vec<Akku>> {
        let sql = format!(
            "SELECT a.id, a.name, a.typ, a.nenn_mah,
                (SELECT l.entladen_mah FROM laeufe l
                  WHERE l.akku_id = a.id AND l.ende IS NOT NULL AND l.programm IN {MESS_PROGRAMME}
                  ORDER BY l.ende DESC LIMIT 1),
                (SELECT COUNT(*) FROM laeufe l WHERE l.akku_id = a.id),
                (SELECT MAX(l.start) FROM laeufe l WHERE l.akku_id = a.id)
             FROM akkus a ORDER BY a.name COLLATE NOCASE"
        );
        let mut abfrage = self.db.prepare(&sql)?;
        let zeilen = abfrage.query_map([], |z| {
            Ok(Akku {
                id: z.get(0)?,
                name: z.get(1)?,
                typ: z.get(2)?,
                nenn_mah: z.get(3)?,
                gemessen_mah: z.get(4)?,
                laeufe: z.get(5)?,
                zuletzt: z.get(6)?,
            })
        })?;
        zeilen.collect()
    }

    pub fn laeufe_von_akku(&self, akku: i64) -> Result<Vec<Lauf>> {
        self.laeufe_wo("akku_id = ?1 ORDER BY start DESC", akku)
    }

    pub fn lauf(&self, id: i64) -> Result<Option<Lauf>> {
        Ok(self.laeufe_wo("id = ?1", id)?.pop())
    }

    /// Der neueste Lauf eines Schachts, ob laufend oder beendet.
    pub fn letzter_lauf(&self, schacht: i64) -> Result<Option<Lauf>> {
        Ok(self.laeufe_wo("schacht = ?1 ORDER BY start DESC LIMIT 1", schacht)?.pop())
    }

    fn laeufe_wo(&self, bedingung: &str, wert: i64) -> Result<Vec<Lauf>> {
        let sql = format!(
            "SELECT id, schacht, akku_id, programm, start, ende, geladen_mah, entladen_mah
             FROM laeufe WHERE {bedingung}"
        );
        let mut abfrage = self.db.prepare(&sql)?;
        let zeilen = abfrage.query_map([wert], |z| {
            Ok(Lauf {
                id: z.get(0)?,
                schacht: z.get(1)?,
                akku_id: z.get(2)?,
                programm: z.get(3)?,
                start: z.get(4)?,
                ende: z.get(5)?,
                geladen_mah: z.get(6)?,
                entladen_mah: z.get(7)?,
            })
        })?;
        zeilen.collect()
    }

    pub fn messwerte(&self, lauf: i64) -> Result<Vec<Messwert>> {
        let mut abfrage = self.db.prepare(
            "SELECT ts, phase, spannung_mv, strom_ma, geladen_mah, entladen_mah, messpunkt
             FROM messwerte WHERE lauf_id = ?1 ORDER BY ts",
        )?;
        let zeilen = abfrage.query_map([lauf], |z| {
            Ok(Messwert {
                ts: z.get(0)?,
                phase: z.get(1)?,
                spannung_mv: z.get(2)?,
                strom_ma: z.get(3)?,
                geladen_mah: z.get(4)?,
                entladen_mah: z.get(5)?,
                messpunkt: z.get(6)?,
            })
        })?;
        zeilen.collect()
    }

    /// Der Lauf als CSV: deutsch mit Semikolon und Dezimalkomma (Excel auf Deutsch),
    /// englisch mit Komma und Dezimalpunkt.
    pub fn lauf_csv(&self, lauf: i64, englisch: bool) -> Result<String> {
        let (kopf, trenner, ja, nein) = if englisch {
            ("Time (Unix),Phase,Voltage (V),Current (mA),Charged (mAh),Discharged (mAh),Measuring point\n", ",", "yes", "no")
        } else {
            ("Zeit (Unix);Phase;Spannung (V);Strom (mA);geladen (mAh);entladen (mAh);Messpunkt\n", ";", "ja", "nein")
        };
        let zahl = |x: f64, stellen: usize| {
            let text = format!("{x:.stellen$}");
            if englisch { text } else { text.replace('.', ",") }
        };
        let mut csv = String::from(kopf);
        for m in self.messwerte(lauf)? {
            let phase = if englisch { phase_englisch(&m.phase) } else { m.phase.as_str() };
            let felder = [
                m.ts.to_string(),
                phase.to_owned(),
                zahl(m.spannung_mv as f64 / 1000.0, 3),
                m.strom_ma.to_string(),
                zahl(m.geladen_mah, 2),
                zahl(m.entladen_mah, 2),
                (if m.messpunkt { ja } else { nein }).to_owned(),
            ];
            csv.push_str(&felder.join(trenner));
            csv.push('\n');
        }
        Ok(csv)
    }
}

fn phase_englisch(phase: &str) -> &str {
    match phase {
        "laden" => "charging",
        "entladen" => "discharging",
        "erhaltung" => "trickle",
        "fertig" => "done",
        "leer" => "empty",
        andere => andere,
    }
}
