# Winmail.dat Viewer

Thunderbird add-on that parses Outlook `winmail.dat` (MS-TNEF) attachments locally and lets you inspect and save their contents. The original message and its attachment are not modified; processing happens on the device.

## Features

- Finds `winmail.dat` / MS-TNEF attachments in the displayed message
- Parses standard TNEF attachment records (`attAttachRenddata`, `attAttachTitle`, and `attAttachData`)
- Shows extracted filenames and sizes
- Previews common image and text files inside the add-on
- Saves extracted files through Thunderbird's download dialog
- Does not upload message data to a server

## Install for testing

1. Open `about:debugging` in Thunderbird.
2. Choose **This Thunderbird** → **Load Temporary Add-on**.
3. Select `manifest.json` from this repository.
4. Open a message containing `winmail.dat` and click the add-on button in the message header.

## Tests

With Node.js installed, run:

```bash
node --test
```

## Limitations

The parser extracts standard TNEF `attAttachData` records. Unusual files that store attachment bytes only in proprietary MAPI properties may need additional support. Inputs larger than 100 MiB are rejected as a safety limit. Preview is provided for common raster images and plain-text formats; other file types can be saved and opened with an appropriate application.

## License

MPL-2.0
