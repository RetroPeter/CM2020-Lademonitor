//! Rohdaten aufzeichnen und wieder abspielen, um ohne Ladegerät zu testen.
//!
//! Eine Aufnahme ist eine Textdatei: je empfangenem Block eine Zeile mit den Millisekunden
//! seit Beginn und den Bytes in Hex. Zeilen mit `#` sind Kommentare.

use std::fs::File;
use std::io::Write;
use std::path::PathBuf;
use std::time::Instant;

const KOPF: &str = "# CM2020 Lademonitor · Rohdaten · 9600 Baud 8N1\n# Millisekunden seit Beginn, empfangene Bytes in Hex\n";

pub struct Aufnahme {
    datei: File,
    beginn: Instant,
    pub pfad: PathBuf,
}

impl Aufnahme {
    pub fn neu(pfad: PathBuf) -> std::io::Result<Self> {
        let mut datei = File::create(&pfad)?;
        datei.write_all(KOPF.as_bytes())?;
        Ok(Self { datei, beginn: Instant::now(), pfad })
    }

    /// Schreibt sofort, ohne Puffer: bricht das Programm ab, bleibt die Aufnahme bis dahin erhalten.
    pub fn schreiben(&mut self, roh: &[u8]) -> std::io::Result<()> {
        writeln!(self.datei, "{} {}", self.beginn.elapsed().as_millis(), hex(roh))
    }
}

/// Ein empfangener Block: Millisekunden seit Beginn der Aufnahme und die Bytes.
pub type Block = (u64, Vec<u8>);

/// Liest eine Aufnahme. Fehler als Kennung für die Oberfläche.
pub fn lesen(inhalt: &str) -> Result<Vec<Block>, String> {
    let mut bloecke = Vec::new();
    for (nr, zeile) in inhalt.lines().enumerate() {
        let zeile = zeile.trim();
        if zeile.is_empty() || zeile.starts_with('#') {
            continue;
        }
        let fehler = || format!("aufnahme_zeile|{}", nr + 1);
        let mut teile = zeile.split_whitespace();
        let ms = teile.next().and_then(|t| t.parse().ok()).ok_or_else(fehler)?;
        let bytes = teile.map(|t| u8::from_str_radix(t, 16)).collect::<Result<Vec<_>, _>>().map_err(|_| fehler())?;
        bloecke.push((ms, bytes));
    }
    if bloecke.is_empty() {
        return Err("aufnahme_leer".into());
    }
    Ok(bloecke)
}

pub fn hex(daten: &[u8]) -> String {
    daten.iter().map(|b| format!("{b:02X}")).collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn liest_eine_aufnahme() {
        let inhalt = format!("{KOPF}0 01 0A FF\n\n2010 {}\n", hex(&[0x1F, 0x8A]));
        let bloecke = lesen(&inhalt).expect("gültig");
        assert_eq!(bloecke, vec![(0, vec![0x01, 0x0A, 0xFF]), (2010, vec![0x1F, 0x8A])]);
    }

    #[test]
    fn meldet_kaputte_zeilen() {
        assert_eq!(lesen("# nur Kopf\n"), Err("aufnahme_leer".into()));
        assert_eq!(lesen("0 01\nabc 02\n"), Err("aufnahme_zeile|2".into()));
        assert_eq!(lesen("0 0G\n"), Err("aufnahme_zeile|1".into()));
    }
}
