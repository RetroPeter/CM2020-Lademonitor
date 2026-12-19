<p align="center">
  <img src="branding/lockup/cm2020-lademonitor-lockup-dark.svg" alt="CM2020 Lademonitor" width="420">
</p>

<h1 align="center">CM2020 Lademonitor</h1>

<p align="center">🇩🇪 <a href="README.md">Deutsch</a> | 🇬🇧 <b>English</b></p>

<p align="center">For the Voltcraft Charge Manager 2020</p>

<p align="center"><a href="https://www.buymeacoffee.com/RetroPeter"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a></p>

**CM2020 Lademonitor** reads the measurements of the Voltcraft Charge Manager 2020 battery charger
over its serial port, shows all ten slots live, records charge and discharge curves and keeps an
archive of your own batteries with their measured capacity. The manufacturer's software has not
been available for years; the Lademonitor ("charge monitor") replaces it on Windows, later on the
Mac too.

> The charger only sends data. As far as is known, programs cannot be started or changed from the
> PC; the Lademonitor listens in and evaluates.

<p align="center">
  <img src="docs/img/live.png" alt="Live view of all ten slots (sample data)" width="900">
</p>
<p align="center">
  <img src="docs/img/kurven.png" alt="Voltage and current of a run with charge and discharge phase (sample data)" width="900">
</p>

## Features

- **Live:** all ten slots with program, phase, voltage, current, charged and discharged capacity,
  run time and a trend line
- **Curves:** voltage and current of a run over time, discharge phases shaded, open-circuit
  measuring points marked, export as CSV (in English with commas and a decimal point)
- **Runs:** the Lademonitor detects start and end by itself; every run is stored with all its
  measurements
- **Batteries:** create batteries and assign them to a slot; table with rated capacity, last
  measured capacity and health in percent, capacity history and runs per battery
- **Settings:** choose the port, remember the connection, raw data monitor to check the link
- **Recording and playback:** record the charger's data stream and play it back later without the
  charger (1×, 10× or 60×); runs from a playback are not saved
- **Notifications:** a Windows notification when a run is done or the charger reports an error
- **Reconnect:** if the connection drops, the Lademonitor tries again by itself
- **Language:** German and English, DE/EN switch at the bottom right
- **Info:** the small "i" at the bottom right opens version, license and notes on use

## Connection

- RS-232 at 9600 baud, 8 data bits, no parity, 1 stop bit
- The charger needs a **null modem cable**. The easiest is a USB null modem adapter with an FTDI
  chip, e.g. StarTech ICUSB232FTN. A plain USB serial cable works with an extra null modem adapter.
- Windows shows the adapter as `COMx`, macOS as `/dev/cu.usbserial-…`.

## Installing

**Windows:** [Releases](https://github.com/RetroPeter/CM2020-Lademonitor/releases) has
`CM2020 Lademonitor_<version>_x64-setup.exe`. Download and run it. It needs the Microsoft Edge
WebView2 runtime, which Windows 10 and 11 usually already have. The installer is not signed: if
Windows shows "Windows protected your PC", start it via "More info" → "Run anyway".

**Mac:** to follow.

The data (batteries, runs, measurements) is kept in an SQLite database in the app data folder, on
Windows in `%APPDATA%\de.retropeter.cm2020lademonitor`.

## Building

Requirements: [Rust](https://rustup.rs) and [Node.js](https://nodejs.org).

```bash
git clone https://github.com/RetroPeter/CM2020-Lademonitor
cd CM2020-Lademonitor
npm install
npm run tauri dev        # run
npm run tauri build      # build the installer
```

The user interface in `src/` is plain HTML, CSS and JavaScript without a build step of its own.

On GitHub, **Actions › Windows-Build › Run workflow** builds the tests and the installer; the result
is then available as a download from the run.

## Project layout

```
src/                     user interface (live, curves, batteries, settings, info), texte.js: German/English
src-tauri/src/protokoll.rs  read the charger's records, synchronise the data stream
src-tauri/src/monitor.rs    serial connection, reconnect, playback, detect runs
src-tauri/src/rohdaten.rs   record raw data and read recordings
src-tauri/src/speicher.rs   SQLite database for batteries, runs and measurements
src-tauri/src/lib.rs        commands for the user interface
branding/                logo, wordmark, app icons
```

Changes per version are listed in [`CHANGELOG.md`](CHANGELOG.md).

## Protocol

Unprompted, the charger sends one record of 22 bytes (big-endian) per slot, without start or end
marker and without a checksum. The description comes from the
[cm2020 project on SourceForge](https://cm2020.sourceforge.net/).

| Byte | Content |
|---|---|
| 1 | slot 1–10 (9 = A, 10 = B) |
| 4 | high nibble status (bit 3 = error), low nibble program (7 CHA, 8 DIS, 9 CHK, A CYC, B ALV) |
| 5 | phase (0 empty, 1/3/5 charging, 2/4/6 discharging, 7 trickle, 8 done) |
| 6–8 | charged capacity in 1/100 mAh |
| 9–11 | discharged capacity in 1/100 mAh |
| 12–13 | voltage in mV |
| 14–15 | current in mA |
| 16–17 | run time in hours and minutes |
| 18 | 0x0A / 0x8A: measuring point, values valid (open-circuit voltage while charging) |
| 19 | 0x1F: battery inserted |
| 21 | maximum charge current in 100 mA |
| 22 | counter, counts down |

## Intended use

CM2020 Lademonitor is a free, non-commercial open-source tool for showing, recording and
evaluating the measurements of the Charge Manager 2020. It does not control the charger and is no
safety monitor: it does not warn of overheating, fire or faulty batteries. The measurements come
from the charger and are without warranty. The Lademonitor is not a product of Conrad or Voltcraft
and is not affiliated with them. The full notes are in the app under "Info". Please report problems
via the [issues](https://github.com/RetroPeter/CM2020-Lademonitor/issues).

## Support

CM2020 Lademonitor is free of charge and free software. If you want to support the project, I'd be
glad of a coffee.

<p align="center"><a href="https://www.buymeacoffee.com/RetroPeter"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a></p>

## License

© 2026 Peter Schäfer (RetroPeter) · [www.RetroPeter.de](https://www.RetroPeter.de)

CM2020 Lademonitor is free software under the
[GNU Affero General Public License v3.0 or later](LICENSE) (AGPL-3.0-or-later).

**Name and logo** "CM2020 Lademonitor" and the Lademonitor logo are excepted from it (AGPL-3.0,
section 7 c and e): anyone who distributes the Lademonitor must use their own name and logo and must
not present their version as the original. Official versions are published only by the author.
Details are in [`NOTICE.md`](NOTICE.md).

"Voltcraft" and "Charge Manager" are trademarks of their respective owners and are used only to
name the supported device.

The open-source components used (Tauri, Rust libraries, SQLite, fonts) and their licenses are listed
in [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
