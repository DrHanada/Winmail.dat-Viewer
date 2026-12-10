# Winmail.dat Viewer

Thunderbird extension that processes Outlook `winmail.dat` (MS-TNEF) attachments locally.

The extension lists the files contained in a selected email's `winmail.dat` attachment. Supported text and image files can be previewed, and any extracted file can be saved through Thunderbird's download interface.

The original email is not modified. Message attachment data is processed in the add-on and is not sent to a remote server.

## Version

0.6.1

## Features

- Detects Outlook `winmail.dat` / MS-TNEF attachments in the displayed message
- Parses standard TNEF attachment records
- Extracts filenames and raw attachment data
- Lists extracted filenames and sizes
- Previews supported image and text files
- Saves extracted files using `browser.downloads.download`
- Supports Japanese and English popup text
- Uses a 600-pixel popup width
- Processes attachments locally in Thunderbird
- Does not modify or delete the original email

## Source layout

- `manifest.json` — extension manifest and permissions
- `src/background.js` — Thunderbird attachment access and save operations
- `src/tnef-parser.js` — MS-TNEF parsing
- `src/popup.html` — popup layout
- `src/popup.js` — popup and extracted-file controls
- `icons/winmail-viewer.svg` — icon source
- `scripts/build_xpi.py` — icon rasterization and XPI packaging
- `requirements.txt` — Python build dependency
- `package.json` — Node.js test/build commands
- `tests/` — parser tests
- `LICENSE` — Mozilla Public License 2.0
- `AMO_SUBMISSION.md` — AMO submission notes

Generated PNG files and XPI archives are build products and are not source files.

## Requirements

The build was designed for:

- Python 3.12
- Node.js 20
- CairoSVG 2.7.1
- No JavaScript transpiler
- No bundler
- No minification
- No obfuscation
- No third-party JavaScript runtime library

A stable internet connection may be needed to install build dependencies.

## Install build dependencies

From the repository root:

```sh
python -m pip install -r requirements.txt
npm install

## Build the XPI

Requirements: Python 3.12 and Node.js 20. The build uses the PNG icon files already in `icons/`; it does not rasterize an SVG or require CairoSVG.

```sh
node --test
python scripts/build_xpi.py