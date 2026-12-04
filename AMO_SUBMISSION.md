# AMO submission preparation (version 0.5.2)

This repository is prepared for a manual Thunderbird add-on submission to addons.mozilla.org (AMO). No submission has been made by this commit; the maintainer must upload and submit the package through their own AMO account.

## Build and validate

Requirements: Python 3.8+ and Node.js 18+.

```sh
node --test
python3 scripts/build_xpi.py
```

The build script validates the manifest and creates `dist/winmail-dat-viewer-0.5.2.xpi`. It packages the manifest, runtime source, and MPL-2.0 license at the XPI root. Check that the generated XPI contains `manifest.json` at its root (not nested under a directory) before upload.

For an additional Mozilla tooling check, install `web-ext` locally and run:

```sh
npx web-ext lint --source-dir .
```

Resolve any errors reported by the linter before submitting. Review warnings against the supported Thunderbird APIs and the target Thunderbird versions.

## Proposed AMO listing text

**Name:** Winmail.dat Viewer

**Summary (English):** Locally inspect, preview, and save files contained in Outlook winmail.dat (TNEF) email attachments.

**Summary (Japanese):** Outlookメールのwinmail.dat（TNEF）に含まれるファイルをThunderbird内で確認・プレビュー・保存します。

**Description:**

> Winmail.dat Viewer extracts files from a selected message's Outlook winmail.dat attachment locally in Thunderbird. It lists the extracted filenames and sizes, previews supported image and text files, and lets you save extracted files. It does not modify the original message or send its contents to a remote service. / 選択したメールのwinmail.datからファイルをThunderbird内で抽出します。ファイル名とサイズを一覧表示し、対応する画像・テキストをプレビューし、保存できます。元メールは変更せず、メール内容を外部サービスへ送信しません。

**Categories/tags (suggested):** Email, Utilities, TNEF, winmail.dat, Outlook

Only select categories and tags actually offered by the current AMO form.

## Privacy and permission disclosure

The add-on processes the selected message's attachments locally. It makes no network requests and does not collect, transmit, or sell personal data. Extracted content is passed to Thunderbird's download manager only when the user chooses SAVE. Verify these statements against every code and dependency change before submission.

- `messagesRead`: read attachment data from the selected email for TNEF extraction.
- `downloads`: save an extracted file after the user presses SAVE.

No account-reading permission is requested. The add-on does not rewrite, send, or delete mail.

## Manual submission checklist

- [ ] Run the tests and create the XPI from the exact source revision intended for release.
- [ ] Review the XPI contents and run `web-ext lint`.
- [ ] Sign in to the AMO Developer Hub and start a new add-on submission.
- [ ] Choose the Thunderbird product/target application when prompted; upload `dist/winmail-dat-viewer-0.5.2.xpi`.
- [ ] Complete the listing using the text above; provide a suitable icon and screenshots if requested by the form.
- [ ] Complete the data-collection/privacy questionnaire truthfully, using the disclosure above as a starting point.
- [ ] Provide the source code/repository link and any source material requested by AMO review.
- [ ] Review automated validation results, fix any issues, and submit for review.
- [ ] After approval, install the AMO-listed version in Thunderbird and test extraction, preview, and SAVE on representative messages.

AMO may change its form, supported metadata, and review requirements. Follow the current instructions displayed in the Developer Hub and respond to reviewer requests. Do not claim approval until AMO has approved the listing.

## Release files

- Repository: https://github.com/DrHanada/Winmail.dat-Viewer
- Current add-on version: `0.5.2` (manifest version is intentionally unchanged)
- License: MPL-2.0
