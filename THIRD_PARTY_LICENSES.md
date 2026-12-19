# Lizenzen verwendeter Bausteine / Third-party licenses

Der CM2020 Lademonitor nutzt die folgenden Open-Source-Bausteine. Die vollständige Liste aller
Rust-Abhängigkeiten mit Versionen steht in `src-tauri/Cargo.lock`; ihre Lizenztexte liegen in
den jeweiligen Paketen auf [crates.io](https://crates.io).

CM2020 Lademonitor uses the following open-source components. The full list of Rust
dependencies with versions is in `src-tauri/Cargo.lock`; their license texts ship with each
package on [crates.io](https://crates.io).

| Baustein / Component | Zweck / Purpose | Lizenz / License |
|---|---|---|
| [Tauri](https://tauri.app) (tauri, tauri-build, wry, tao) | Programmfenster, Oberfläche | MIT oder Apache-2.0 |
| [tauri-plugin-opener](https://github.com/tauri-apps/plugins-workspace) | Links im Browser öffnen | MIT oder Apache-2.0 |
| [webview2-com](https://github.com/wravery/webview2-rs) | WebView2 unter Windows | MIT |
| Microsoft Edge WebView2 Loader | WebView2 unter Windows | Microsoft-Lizenz für den WebView2 SDK |
| [serialport](https://github.com/serialport/serialport-rs) | serielle Schnittstelle | MPL-2.0 |
| [rusqlite](https://github.com/rusqlite/rusqlite), libsqlite3-sys | Datenbank-Anbindung | MIT |
| [SQLite](https://sqlite.org) | Datenbank | Public Domain |
| [tauri-plugin-notification](https://github.com/tauri-apps/plugins-workspace) | Benachrichtigungen | MIT oder Apache-2.0 |
| [serde](https://serde.rs), serde_json | Datenaustausch | MIT oder Apache-2.0 |
| [IBM Plex Sans / Mono](https://github.com/IBM/plex) | Schriften | SIL Open Font License 1.1 (`src/fonts/OFL.txt`) |

Die Protokollbeschreibung des Charge Manager 2020 stammt aus dem Projekt
[cm2020](https://cm2020.sourceforge.net/) (J. Friedrich). Aus diesem Projekt wird kein Code
verwendet.

The protocol description of the Charge Manager 2020 comes from the
[cm2020](https://cm2020.sourceforge.net/) project (J. Friedrich). No code from that project is
used.
