# Winmail.dat Viewer

Thunderbird add-on that locally extracts files from Outlook `winmail.dat` (MS-TNEF) attachments. It does not and cannot rewrite the original message or replace its attachment; extracted files are shown in the add-on popup and can be previewed or saved.

## Use

1. Install/reload the add-on, then restart Thunderbird if the old toolbar action remains.
2. Select or open the email containing `winmail.dat`.
3. Click the add-on's **winmail.dat の内容を表示** button in the message header or toolbar. If it is not visible, right-click the toolbar → **Customize…** and add **winmail.dat Viewer**.
4. The popup displays extracted filenames. Use **表示** for supported image/text previews and **保存** to save an extracted file.

The original `winmail.dat` remains attached and unchanged; this is normal. The add-on does not modify email contents.

## Troubleshooting

The popup now reports whether no TNEF attachment was found or parsing failed, including the parser error. The parser supports the standard TNEF `attAttachRenddata`, `attAttachTitle`, and `attAttachData` attachment records. Unusual MAPI-only variants may need additional support. Inputs are limited to 100 MiB; in-popup preview is limited to 12 MiB.

## Tests

Run `node --test` with Node.js installed.

## License

MPL-2.0
