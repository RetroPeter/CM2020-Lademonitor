// Unter Windows ohne zusätzliches Konsolenfenster starten.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    cm2020_lademonitor_lib::run()
}
