#!/usr/bin/env python3
"""Build a clean XPI for Thunderbird AMO submission."""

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
    files = [
        MANIFEST,
        ROOT / "LICENSE"
    ]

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


def main():
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    version = manifest.get("version")

    if not version:
        raise SystemExit("manifest.json has no version")

    if manifest.get("manifest_version") != 2:
        raise SystemExit(
            "Unexpected manifest version; review before packaging"
        )

    if manifest.get("default_locale") != "en_US":
        raise SystemExit(
            "manifest.json must declare default_locale as en_US"
        )

    generate_icons()
    files = package_files()

    DIST.mkdir(exist_ok=True)
    output = DIST / f"winmail-dat-viewer-{version}.xpi"

    with zipfile.ZipFile(
        output,
        "w",
        compression=zipfile.ZIP_DEFLATED
    ) as archive:
        for path in files:
            archive.write(path, path.relative_to(ROOT).as_posix())

    required = [
        "manifest.json",
        "src/background.js",
        "src/tnef-parser.js",
        "src/popup.html",
        "src/popup.js",
        "LICENSE",
        "_locales/en_US/messages.json",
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

    print(f"Created {output.relative_to(ROOT)}")


if __name__ == "__main__":
    main()