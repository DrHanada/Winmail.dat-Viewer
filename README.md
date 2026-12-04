# Winmail.dat Viewer

Thunderbird add-on that extracts files from Outlook `winmail.dat` (MS-TNEF) attachments locally. The original message is not modified.

## Version 0.5.1

Fixes extraction of standard TNEF attributes. Each attribute header includes a 4-byte type field before its 4-byte data length; earlier builds interpreted the type bytes as the length, causing a truncated-record error and preventing files such as `image001.png` from being extracted. This version parses the complete header and preserves the exact attachment payload bytes.

## Use

1. Reload or reinstall the add-on in Thunderbird.
2. Select or open the email containing `winmail.dat`.
3. Click **winmail.dat の内容を表示** in the message header or toolbar.
4. Check the extracted filename and use **表示** or **保存**. PNG images can be previewed; the original TNEF attachment remains unchanged.

## Tests

Run `node --test` with Node.js installed. The parser tests include a TNEF fixture containing an `image001.png` name and PNG signature bytes.

## Limitations

The parser supports standard TNEF attachment records. Some unusual MAPI-only variants may require additional support. Inputs are limited to 100 MiB and previews to 12 MiB.

## License

MPL-2.0
