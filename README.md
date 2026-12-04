# Winmail.dat Viewer

Thunderbird add-on that locally extracts files from Outlook `winmail.dat` (MS-TNEF) attachments. The original message is not modified.

## Version 0.5.1

Corrected the TNEF attribute header layout: the attribute type field is a 2-byte WORD, followed by the 4-byte data length. The previous parser treated the type as 4 bytes, shifting the length field and incorrectly reporting a truncated attribute. This fix keeps the requested add-on version at 0.5.1.

To use, reload the add-on in Thunderbird, open the email, and click **winmail.dat の内容を表示**. The extracted file should appear by name (for example `image001.png`) with options to preview or save. The source message remains unchanged.

Run parser tests with `node --test`.

## License

MPL-2.0
