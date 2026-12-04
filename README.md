# Winmail.dat Viewer

Thunderbird add-on for viewing and saving files from Outlook `winmail.dat` (TNEF) attachments.

## Features

- Finds `winmail.dat` and TNEF attachments in the displayed message
- Parses TNEF locally in Thunderbird
- Lists extracted filenames and sizes
- Saves each extracted file using the browser download dialog
- No server upload or external processing

## Installation

1. Open `about:debugging` in Thunderbird.
2. Choose **This Thunderbird**.
3. Select **Load Temporary Add-on**.
4. Open `manifest.json` from this repository.

## Build

Package the repository contents with:

```bash
zip -r -FS winmail-dat-viewer.xpi manifest.json src/*
```

## Development limits

The included parser intentionally covers common TNEF attachment properties but may not extract every proprietary or unusual TNEF variant. It can be extended with robust MIME/TNEF library support if needed.

## License

MPL-2.0
