# Winmail.dat Viewer

Thunderbird add-on that locally extracts files from Outlook `winmail.dat` (MS-TNEF) attachments. It does not rewrite the original message.

## Version 0.1.0

The popup now has an explicit 600-pixel width and minimum width on both the document and body. This avoids the extremely narrow popup layout in some Thunderbird configurations.

## Use

1. Reload or reinstall the add-on in Thunderbird.
2. Select or open the email containing `winmail.dat`.
3. Click **winmail.dat の内容を表示** in the message header or toolbar. If needed, use toolbar customization to add the add-on button.
4. Use **表示** for supported image/text previews and **保存** to save an extracted file.

The original `winmail.dat` remains attached and unchanged.

## Limitations

The parser supports standard TNEF attachment records. Some unusual MAPI-only variants may require additional support. Inputs are limited to 100 MiB and previews to 12 MiB.

## Tests

Run `node --test` with Node.js installed.

## License

MPL-2.0
