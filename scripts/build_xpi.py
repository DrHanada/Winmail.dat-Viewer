#!/usr/bin/env python3
"""Build a clean XPI for the Thunderbird AMO submission."""

from pathlib import Path
import json
import zipfile

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "manifest.json"
DIST = ROOT / "dist"


def main():
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    version = manifest.get("version")
    if not version:
        raise SystemExit("manifest.json has no version")
    if manifest.get("manifest_version") != 2:
        raise SystemExit("Unexpected manifest version; review before packaging")

    files = [MANIFEST, ROOT / "LICENSE"]
    files.extend(sorted((ROOT / "src").glob("*")))
    missing = [str(path.relative_to(ROOT)) for path in files if not path.is_file()]
    if missing:
        raise SystemExit("Missing package files: " + ", ".join(missing))

    DIST.mkdir(exist_ok=True)
    output = DIST / f"winmail-dat-viewer-{version}.xpi"
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in files:
            archive.write(path, path.relative_to(ROOT).as_posix())

    with zipfile.ZipFile(output) as archive:
        names = set(archive.namelist())
        if "manifest.json" not in names:
            raise SystemExit("Invalid XPI: manifest.json is not at the archive root")
        for required in ("src/background.js", "src/tnef-parser.js", "src/popup.html", "src/popup.js", "LICENSE"):
            if required not in names:
                raise SystemExit(f"Invalid XPI: missing {required}")

    print(f"Created {output.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
