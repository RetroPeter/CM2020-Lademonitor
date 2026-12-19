//! Datensätze des Charge Manager 2020.
//!
//! Das Gerät sendet ohne Aufforderung fortlaufend Datensätze zu je 22 Byte
//! (Big-Endian), einen pro Schacht. Es gibt weder Start- noch Endmarke noch
//! Prüfsumme: Der Datenstrom wird über plausible Werte und fortlaufende
//! Schachtnummern synchronisiert.

use serde::Serialize;

pub const RAHMEN_LAENGE: usize = 22;
pub const SCHACHT_ANZAHL: usize = 10;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Phase {
    Leer,
    Laden,
    Entladen,
    Erhaltung,
    Fertig,
}

impl Phase {
    fn aus_byte(b: u8) -> Option<Self> {
        match b {
            0 => Some(Phase::Leer),
            1 | 3 | 5 => Some(Phase::Laden),
            2 | 4 | 6 => Some(Phase::Entladen),
            7 => Some(Phase::Erhaltung),
            8 => Some(Phase::Fertig),
            _ => None,
        }
    }

    pub fn aktiv(self) -> bool {
        matches!(self, Phase::Laden | Phase::Entladen)
    }

    pub fn als_text(self) -> &'static str {
        match self {
            Phase::Leer => "leer",
            Phase::Laden => "laden",
            Phase::Entladen => "entladen",
            Phase::Erhaltung => "erhaltung",
            Phase::Fertig => "fertig",
        }
    }
}

fn programm_aus_nibble(n: u8) -> Option<&'static str> {
    match n {
        0x7 => Some("CHA"),
        0x8 => Some("DIS"),
        0x9 => Some("CHK"),
        0xA => Some("CYC"),
        0xB => Some("ALV"),
        _ => None,
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Datensatz {
    /// 1 bis 10; 9 und 10 sind die Schächte A und B.
    pub schacht: u8,
    pub programm: Option<&'static str>,
    pub phase: Phase,
    pub fehler: bool,
    pub geladen_mah: f64,
    pub entladen_mah: f64,
    pub spannung_mv: u16,
    /// Negativ beim Entladen.
    pub strom_ma: i32,
    pub laufzeit_min: u32,
    /// Byte 18 meldet, dass Spannung und Strom in diesem Datensatz die
    /// echten Messwerte sind (beim Laden die Leerlaufspannung).
    pub messpunkt: bool,
    pub akku_erkannt: bool,
    pub max_strom_ma: u16,
    pub zaehler: u8,
}

fn be16(b: &[u8]) -> u16 {
    u16::from_be_bytes([b[0], b[1]])
}

fn be24(b: &[u8]) -> u32 {
    u32::from_be_bytes([0, b[0], b[1], b[2]])
}

/// Liest einen Rahmen. `None`, wenn die Werte nicht plausibel sind.
pub fn lesen(r: &[u8]) -> Option<Datensatz> {
    if r.len() != RAHMEN_LAENGE {
        return None;
    }
    let schacht = r[0];
    let modus = r[3] & 0x0F;
    let minuten = r[16];
    if !(1..=SCHACHT_ANZAHL as u8).contains(&schacht) || minuten > 59 {
        return None;
    }
    if modus != 0 && programm_aus_nibble(modus).is_none() {
        return None;
    }
    let phase = Phase::aus_byte(r[4])?;
    let strom = i32::from(be16(&r[13..15]));

    Some(Datensatz {
        schacht,
        programm: programm_aus_nibble(modus),
        phase,
        fehler: r[3] & 0x80 != 0,
        geladen_mah: f64::from(be24(&r[5..8])) / 100.0,
        entladen_mah: f64::from(be24(&r[8..11])) / 100.0,
        spannung_mv: be16(&r[11..13]),
        strom_ma: if phase == Phase::Entladen { -strom } else { strom },
        laufzeit_min: u32::from(r[15]) * 60 + u32::from(minuten),
        messpunkt: matches!(r[17], 0x0A | 0x8A),
        akku_erkannt: r[18] == 0x1F || phase != Phase::Leer,
        max_strom_ma: u16::from(r[20]) * 100,
        zaehler: r[21],
    })
}

/// Findet die Rahmengrenzen im fortlaufenden Datenstrom.
#[derive(Default)]
pub struct Synchronisierer {
    puffer: Vec<u8>,
    eingerastet: bool,
}

impl Synchronisierer {
    pub fn einspeisen(&mut self, daten: &[u8]) -> Vec<Datensatz> {
        self.puffer.extend_from_slice(daten);
        let mut saetze = Vec::new();
        loop {
            if !self.eingerastet {
                if self.puffer.len() < 2 * RAHMEN_LAENGE {
                    break;
                }
                let (a, b) = self.puffer.split_at(RAHMEN_LAENGE);
                if passen_zusammen(a, &b[..RAHMEN_LAENGE]) {
                    self.eingerastet = true;
                } else {
                    self.puffer.remove(0);
                    continue;
                }
            }
            if self.puffer.len() < RAHMEN_LAENGE {
                break;
            }
            match lesen(&self.puffer[..RAHMEN_LAENGE]) {
                Some(satz) => {
                    saetze.push(satz);
                    self.puffer.drain(..RAHMEN_LAENGE);
                }
                None => {
                    self.eingerastet = false;
                    self.puffer.remove(0);
                }
            }
        }
        saetze
    }
}

/// Zwei plausible Rahmen mit fortlaufender Schachtnummer.
fn passen_zusammen(a: &[u8], b: &[u8]) -> bool {
    match (lesen(a), lesen(b)) {
        (Some(x), Some(y)) => usize::from(y.schacht) == usize::from(x.schacht) % SCHACHT_ANZAHL + 1,
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rahmen(schacht: u8) -> [u8; RAHMEN_LAENGE] {
        let mut r = [0u8; RAHMEN_LAENGE];
        r[0] = schacht;
        r[3] = 0x0A; // CYC
        r[4] = 4; // Entladen
        r[5..8].copy_from_slice(&[0x01, 0xE2, 0x40]); // 123456 -> 1234,56 mAh
        r[11..13].copy_from_slice(&1198u16.to_be_bytes());
        r[13..15].copy_from_slice(&900u16.to_be_bytes());
        r[15] = 2;
        r[16] = 14;
        r[17] = 0x0A;
        r[18] = 0x1F;
        r[20] = 0x14;
        r[21] = 0x05;
        r
    }

    #[test]
    fn liest_einen_rahmen() {
        let s = lesen(&rahmen(3)).expect("plausibel");
        assert_eq!(s.schacht, 3);
        assert_eq!(s.programm, Some("CYC"));
        assert_eq!(s.phase, Phase::Entladen);
        assert!((s.geladen_mah - 1234.56).abs() < 1e-9);
        assert_eq!(s.spannung_mv, 1198);
        assert_eq!(s.strom_ma, -900);
        assert_eq!(s.laufzeit_min, 134);
        assert!(s.messpunkt);
        assert_eq!(s.max_strom_ma, 2000);
    }

    #[test]
    fn verwirft_unplausible_rahmen() {
        let mut r = rahmen(1);
        r[0] = 11;
        assert!(lesen(&r).is_none());
        let mut r = rahmen(1);
        r[4] = 9;
        assert!(lesen(&r).is_none());
    }

    #[test]
    fn rastet_nach_muell_ein() {
        let mut daten = vec![0xFF, 0x13, 0x00];
        for n in [4, 5, 6] {
            daten.extend_from_slice(&rahmen(n));
        }
        let mut sync = Synchronisierer::default();
        let mut saetze = sync.einspeisen(&daten[..30]);
        saetze.extend(sync.einspeisen(&daten[30..]));
        let schaechte: Vec<u8> = saetze.iter().map(|s| s.schacht).collect();
        assert_eq!(schaechte, vec![4, 5, 6]);
    }
}
