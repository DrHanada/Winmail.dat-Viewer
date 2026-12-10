#!/usr/bin/env python3
"""Build and validate a clean XPI for Thunderbird AMO submission."""

from pathlib import Path
import json
import re
import struct
import zipfile

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "manifest.json"
DIST = ROOT / "dist"
ICON_SIZES = (32, 64, 128)


def validate_locales(manifest):
    default_locale = manifest.get("default_locale")
    if not default_locale:
        raise SystemExit("manifest.json must declare default_locale")

    locale_dir = ROOT / "_locales"
    locale_files = sorted(locale_dir.glob("*/messages.json"))
    if not locale_files:
        raise SystemExit("No _locales/*/messages.json files were found")

    loaded = {}
    for path in locale_files:
        try:
            loaded[path.parent.name] = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            raise SystemExit(
                f"Invalid locale JSON in {path.relative_to(ROOT)}: {exc}"
            ) from exc

    if default_locale not in loaded:
        raise SystemExit(
            f"Missing default locale file: _locales/{default_locale}/messages.json"
        )

    default_messages = loaded[default_locale]
    for locale, messages in loaded.items():
        for key, entry in messages.items():
            if not isinstance(entry, dict) or not isinstance(entry.get("message"), str):
                raise SystemExit(
                    f"Invalid message entry '{key}' in locale '{locale}'"
                )

            placeholders = entry.get("placeholders", {})
            for placeholder in re.findall(
                r"\$([A-Z][A-Z0-9_]*)\$", entry["message"]
            ):
                placeholder_key = placeholder.lower()
                if placeholder_key not in placeholders:
                    raise SystemExit(
                        f"Missing placeholder '{placeholder_key}' for '{key}' "
                        f"in locale '{locale}'"
                    )

        missing_keys = set(default_messages) - set(messages)
        if missing_keys:
            raise SystemExit(
                f"Locale '{locale}' is missing keys: "
                f"{', '.join(sorted(missing_keys))}"
            )


def validate_icon(path, expected_size):
    try:
        with path.open("rb") as icon:
            header = icon.read(24)
    except OSError as exc:
        raise SystemExit(f"Cannot read icon {path.relative_to(ROOT)}: {exc}") from exc

    if len(header) != 24 or header[:8] != b"\x89PNG\r\n\x1a\n":
        raise SystemExit(f"Invalid PNG icon: {path.relative_to(ROOT)}")

    width, height = struct.unpack(">II", header[16:24])
    if (width, height) != (expected_size, expected_size):
        raise SystemExit(
            f"Icon {path.relative_to(ROOT)} must be {expected_size}x{expected_size}; "
            f"found {width}x{height}"
        )


def package_files(manifest):
    files = [MANIFEST, ROOT / "LICENSE"]
    files.extend(sorted((ROOT / "src").glob("*")))
    files.extend(sorted((ROOT / "_locales").glob("*/messages.json")))

    icon_paths = []
    for size in ICON_SIZES:
        path = ROOT / "icons" / f"icon-{size}.png"
        validate_icon(path, size)
        icon_paths.append(path)

    files.extend(icon_paths)

    missing = [
        str(path.relative_to(ROOT))
        for path in files
        if not path.is_file()
    ]
    if missing:
        raise SystemExit("Missing package files: " + ", ".join(missing))

    for size in ICON_SIZES:
        expected = f"icons/icon-{size}.png"
        if manifest.get("icons", {}).get(str(size)) != expected:
            raise SystemExit(
                f"manifest.json icons[{size}] must point to {expected}"
            )

    return files


def main():
    try:
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise SystemExit(f"Invalid manifest.json: {exc}") from exc

    version = manifest.get("version")
    if not version:
        raise SystemExit("manifest.json has no version")

    if manifest.get("manifest_version") != 2:
        raise SystemExit("Unexpected manifest version; review before packaging")

    validate_locales(manifest)
    files = package_files(manifest)

    DIST.mkdir(exist_ok=True)
    output = DIST / f"winmail-dat-viewer-{version}.xpi"

    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in files:
            archive.write(path, path.relative_to(ROOT).as_posix())

    required = [
        "manifest.json",
        "src/background.js",
        "src/tnef-parser.js",
        "src/popup.html",
        "src/popup.js",
        "LICENSE",
        f"_locales/{manifest['default_locale']}/messages.json",
        "_locales/ja/messages.json"
    ]
    required.extend(f"icons/icon-{size}.png" for size in ICON_SIZES)

    with zipfile.ZipFile(output) as archive:
        names = set(archive.namelist())
        for name in required:
            if name not in names:
                raise SystemExit(f"Invalid XPI: missing {name}")

        try:
            packaged_manifest = json.loads(archive.read("manifest.json"))
            for name in names:
                if name.startswith("_locales/") and name.endswith("/messages.json"):
                    json.loads(archive.read(name))

            for size in ICON_SIZES:
                icon_name = f"icons/icon-{size}.png"
                data = archive.read(icon_name)
                if data[:8] != b"\x89PNG\r\n\x1a\n":
                    raise SystemExit(f"Invalid PNG packaged in XPI: {icon_name}")
                width, height = struct.unpack(">II", data[16:24])
                if (width, height) != (size, size):
                    raise SystemExit(f"Incorrect icon dimensions in XPI: {icon_name}")

            if packaged_manifest.get("version") != version:
                raise SystemExit("XPI manifest version does not match package filename")
        except json.JSONDecodeError as exc:
            raise SystemExit(f"Invalid JSON packaged in XPI: {exc}") from exc

    print(f"Created {output.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
