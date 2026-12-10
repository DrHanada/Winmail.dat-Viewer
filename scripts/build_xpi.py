#!/usr/bin/env python3
"""Build and validate a clean XPI for Thunderbird AMO submission."""

from pathlib import Path
import json
import zipfile

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "manifest.json"
DIST = ROOT / "dist"
ICON_SIZES = (32, 48, 96)


def generate_icons():
    try:
        import cairosvg
    except ImportError as exc:
        raise SystemExit(
            "CairoSVG is required. Install it with: "
            "python -m pip install -r requirements.txt"
        ) from exc

    source = ROOT / "icons" / "winmail-viewer.svg"
    if not source.is_file():
        raise SystemExit("Missing icon source: icons/winmail-viewer.svg")

    for size in ICON_SIZES:
        target = ROOT / "icons" / f"winmail-viewer-{size}.png"
        cairosvg.svg2png(
            url=str(source),
            write_to=str(target),
            output_width=size,
            output_height=size
        )


def package_files():
    files = [MANIFEST, ROOT / "LICENSE"]
    files.extend(sorted((ROOT / "src").glob("*")))
    files.extend(sorted((ROOT / "_locales").glob("*/messages.json")))
    files.extend(
        ROOT / "icons" / f"winmail-viewer-{size}.png"
        for size in ICON_SIZES
    )

    missing = [
        str(path.relative_to(ROOT))
        for path in files
        if not path.is_file()
    ]
    if missing:
        raise SystemExit("Missing package files: " + ", ".join(missing))

    return files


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
            raise SystemExit(f"Invalid locale JSON in {path.relative_to(ROOT)}: {exc}") from exc

    if default_locale not in loaded:
        raise SystemExit(
            f"Missing default locale file: _locales/{default_locale}/messages.json"
        )

    default_messages = loaded[default_locale]
    for locale, messages in loaded.items():
        for key, entry in messages.items():
            if not isinstance(entry, dict) or not isinstance(entry.get("message"), str):
                raise SystemExit(f"Invalid message entry '{key}' in locale '{locale}'")

            message = entry["message"]
            placeholders = entry.get("placeholders", {})
            for placeholder in __import__("re").findall(r"\$([A-Z][A-Z0-9_]*)\$", message):
                placeholder_key = placeholder.lower()
                if placeholder_key not in placeholders:
                    raise SystemExit(
                        f"Missing placeholder '{placeholder_key}' for '{key}' in locale '{locale}'"
                    )

        missing_keys = set(default_messages) - set(messages)
        if missing_keys:
            raise SystemExit(
                f"Locale '{locale}' is missing keys: {', '.join(sorted(missing_keys))}"
            )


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
    generate_icons()
    files = package_files()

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
    required.extend(
        f"icons/winmail-viewer-{size}.png"
        for size in ICON_SIZES
    )

    with zipfile.ZipFile(output) as archive:
        names = set(archive.namelist())
        for name in required:
            if name not in names:
                raise SystemExit(f"Invalid XPI: missing {name}")

        try:
            json.loads(archive.read("manifest.json"))
            for name in names:
                if name.startswith("_locales/") and name.endswith("/messages.json"):
                    json.loads(archive.read(name))
        except json.JSONDecodeError as exc:
            raise SystemExit(f"Invalid JSON packaged in XPI: {exc}") from exc

    print(f"Created {output.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
