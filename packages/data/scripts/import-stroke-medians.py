#!/usr/bin/env python3
"""Extract offline stroke reference data from the pinned Hanzi Writer Data release."""

import argparse
import hashlib
import json
import math
import tarfile
from datetime import date
from pathlib import Path


VERSION = "2.0.1"
ARCHIVE_SHA256 = "72baf3d82b114e60d6e40ea05f24d2262a05cd39d544e2f322ba2fceb7beff15"
NOTICE = (
    f"Hanzi Writer Data {VERSION}, from Make Me a Hanzi and Arphic Technology "
    f"(copyright 1999), under the Arphic Public License. On {date.today()} Dao of Ink "
    "selected catalog glyphs and exported their stroke medians as a glyph-keyed "
    "JSON object. Stroke coordinates were preserved."
)
REPO_ROOT = Path(__file__).resolve().parents[3]
STROKES_DIR = REPO_ROOT / "packages" / "data" / "src" / "strokes"
LICENSE_DIR = REPO_ROOT / "apps" / "client" / "public" / "licenses"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("catalog", nargs="+", type=Path, help="JSON character arrays")
    args = parser.parse_args()

    if hashlib.sha256(args.archive.read_bytes()).hexdigest() != ARCHIVE_SHA256:
        parser.error(f"unexpected SHA-256 for hanzi-writer-data {VERSION}")

    characters = {
        row["char"]
        for path in args.catalog
        for row in json.loads(path.read_text(encoding="utf-8"))
    }
    legacy = json.loads((STROKES_DIR / "stroke-data.json").read_text(encoding="utf-8"))
    characters.difference_update(row["char"] for row in legacy)
    lines = []
    missing = []

    with tarfile.open(args.archive, "r:gz") as archive:
        members = set(archive.getnames())
        license_file = archive.extractfile("package/ARPHICPL.TXT")

        if license_file is None:
            parser.error("upstream license file is missing")

        LICENSE_DIR.mkdir(parents=True, exist_ok=True)
        (LICENSE_DIR / "ARPHICPL.TXT").write_bytes(license_file.read())

        for char in sorted(characters):
            name = f"package/{char}.json"
            if name not in members:
                missing.append(char)
                continue

            source = archive.extractfile(name)
            if source is None:
                parser.error(f"upstream stroke file {name} is unreadable")

            medians = json.load(source)["medians"]
            if not medians or any(
                len(median) < 2
                or any(len(point) != 2 or not all(math.isfinite(value) for value in point) for point in median)
                for median in medians
            ):
                parser.error(f"invalid stroke medians for {char}")

            lines.append(f"    {json.dumps(char, ensure_ascii=False)}: {json.dumps(medians)}")

    output = "{\n  \"notice\": " + json.dumps(NOTICE) + ',\n  "medians": {\n'
    output += ",\n".join(lines) + "\n  }\n}\n"
    (STROKES_DIR / "stroke-medians.json").write_text(output, encoding="utf-8")
    print(f"Imported {len(lines)} glyphs with stroke medians")
    if missing:
        print(f"No source medians for {len(missing)} glyphs: {''.join(missing)}")


if __name__ == "__main__":
    main()
