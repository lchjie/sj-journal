"""Build the redistributed UI subsets from the upstream SIL OFL fonts."""
import argparse
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


def build(source, target, family, characters, weight=None):
    font = TTFont(source)
    if weight is not None:
        instantiateVariableFont(font, {"wght": weight}, inplace=True)
    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_legacy = True
    options.name_languages = ["*"]
    sub = subset.Subsetter(options=options)
    sub.populate(text=characters)
    sub.subset(font)
    placeholder = family.replace(" ", "")
    for record in list(font["name"].names):
        replacements = {
            1: family, 2: "Regular", 3: placeholder, 4: family, 6: placeholder,
            16: family, 17: "Regular", 21: family, 22: "Regular", 25: placeholder,
        }
        if record.nameID in replacements:
            font["name"].setName(
                replacements[record.nameID],
                record.nameID, record.platformID, record.platEncID, record.langID,
            )
    font.flavor = "woff2"
    font.save(DIST / target)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("noto_sans", type=Path)
    parser.add_argument("noto_serif", type=Path)
    parser.add_argument("ibm_plex", type=Path)
    args = parser.parse_args()
    text_files = [
        DIST / "index.html", DIST / "journal.js", DIST / "select-ui.js",
        DIST / "prop-rules.js", DIST / "prop-input.js",
        DIST / "prop-extra.js", DIST / "rule-library.js", ROOT / "server" / "rule-documents.mjs",
        DIST / "help.js", DIST / "help-content.js",
        ROOT / "server" / "calendar.mjs",
    ]
    text = "".join(p.read_text(encoding="utf-8") for p in text_files)
    chinese = "".join(sorted({c for c in text if 0x2E80 <= ord(c) <= 0xFFFF}))
    printable = "".join(chr(n) for n in range(32, 127)) + "\u00a0\u00b7\u2212"
    build(args.noto_sans, "journal-han.woff2", "SJ Journal Sans", chinese)
    build(args.noto_serif, "journal-serif.woff2", "SJ Journal Serif", chinese, 650)
    build(args.ibm_plex, "journal-mono.woff2", "SJ Journal Numerals", printable)


if __name__ == "__main__":
    main()
