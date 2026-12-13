"""Build versioned V4 web assets and a server-only tafsir index from the supplied QUL bundles."""
import base64
import gzip
from html.parser import HTMLParser
from io import BytesIO
import json
from pathlib import Path
import re
from zipfile import ZipFile

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
QUL = ROOT / "qul-bundle"
V4 = ROOT / "qul-bundlev4" / "font"
READER = ROOT / "artifacts/wirdcircle/public/qul/v4-20260106"
SERVER = ROOT / "artifacts/api-server/src/lib/data"

def archive_json(path):
    with ZipFile(path) as archive:
        name, = (name for name in archive.namelist() if name.endswith(".json"))
        return json.loads(archive.read(name))

def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

def location(key):
    return tuple(map(int, key.split(":")))

def build_reader():
    words = archive_json(QUL / "quran-script/v4-glyphs-with-tajweed-word-by-word/qpc-v4.json.zip")
    canonical = archive_json(QUL / "quran-script/kfgqpc-hafs-script-word-by-word/qpc-hafs-word-by-word.json.zip")
    if words.keys() != canonical.keys():
        raise ValueError("V4 and Hafs word locations do not match")
    pages = []
    expected_marker = False
    previous_verse = None
    for key in sorted(words, key=location):
        surah, ayah, word = location(key)
        verse = f"{surah}:{ayah}"
        glyph = words[key]["text"]
        if glyph.startswith("\ufc41"):
            if word != 1:
                raise ValueError(f"Mushaf page unexpectedly starts mid-ayah at {key}")
            pages.append({})
        if verse != previous_verse:
            if previous_verse is not None and not expected_marker:
                raise ValueError(f"Missing end marker at {previous_verse}")
            pages[-1][verse] = []
            expected_marker = False
        elif expected_marker:
            raise ValueError(f"Unexpected word following end marker at {key}")
        marker = canonical[key]["text"].strip()
        expected_marker = marker.isdecimal()
        if expected_marker and int(marker) != ayah:
            raise ValueError(f"End marker number does not match {key}")
        pages[-1][verse].append(glyph)
        previous_verse = verse
    if not expected_marker or len(pages) != 604 or sum(map(len, pages)) != 6236:
        raise ValueError("Unexpected Mushaf page or ayah counts")
    READER.mkdir(parents=True, exist_ok=True)
    with ZipFile(V4 / "qpc-v4-tajweed-font/woff2.zip") as archive:
        for number, page in enumerate(pages, 1):
            name = f"p{number}.woff2"
            binary = archive.read(name)
            with TTFont(BytesIO(binary)) as font:
                cmap = font.getBestCmap()
                unknown = {
                    char for ayah in page.values() for word in ayah for char in word
                    if ord(char) not in cmap and char not in "\u200c\u200d\ufe0f"
                }
                if unknown or len(font["CPAL"].palettes) < 2:
                    raise ValueError(f"Incompatible V4 words or palette on page {number}: {unknown!r}")
            (READER / name).write_bytes(binary)
            write_json(READER / f"p{number}.json", page)
    with ZipFile(V4 / "surah-name-fonts-v4/surah-name-v4.woff2.zip") as archive:
        (READER / "surah-name-v4.woff2").write_bytes(archive.read("surah-name-v4.woff2"))
    names = archive_json(V4 / "surah-name-fonts-v4/ligatures.json.zip")
    if list(names.values())[1:] != [f"surah{i:03d}" for i in range(1, 115)]:
        raise ValueError("Unexpected Surah heading ligatures")

class PlainText(HTMLParser):
    blocks = {"p", "div", "br", "li", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6"}
    suppressed = {"script", "style"}

    def __init__(self):
        super().__init__()
        self.parts = []
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        if tag in self.suppressed:
            self.hidden += 1
        if tag in self.blocks and not self.hidden:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in self.suppressed and self.hidden:
            self.hidden -= 1
        if tag in self.blocks and not self.hidden:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(re.sub(r"\s+", " ", data))

    def paragraphs(self):
        return [line.strip() for line in "".join(self.parts).splitlines() if line.strip()]

def build_tafsir(lang, path):
    raw = archive_json(path)
    covers = {}
    sections = {}
    for key, value in raw.items():
        target = value
        seen = {key}
        anchor = key
        while isinstance(target, str):
            if target not in raw or target in seen:
                raise ValueError(f"Invalid tafsir reference {key} → {target}")
            seen.add(target)
            anchor = target
            target = raw[target]
        if not isinstance(target, dict) or "text" not in target:
            raise ValueError(f"Invalid tafsir entry {key}")
        covers[key] = anchor
        if anchor not in sections:
            text = PlainText()
            text.feed(target["text"])
            paragraphs = text.paragraphs()
            if not paragraphs:
                raise ValueError(f"Empty tafsir entry {anchor}")
            sections[anchor] = paragraphs
    data = {"covers": covers, "sections": sections}
    payload = gzip.compress(json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0)
    SERVER.mkdir(parents=True, exist_ok=True)
    filename = SERVER / f"qul-tafsir-{lang}.ts"
    filename.write_text("// Generated by scripts/import-qul.py.\nexport default " +
                        json.dumps(base64.b64encode(payload).decode()) + ";\n", encoding="utf-8")
    print(lang, len(covers), "ayah references,", len(sections), "commentary entries")

def build_surah_info():
    source = QUL / "surah-info/surah-info-english/surah-info-en.json.zip"
    chapters = archive_json(source)
    themes = {}
    for key, chapter in chapters.items():
        body = chapter["text"]
        headings = list(re.finditer(r"<h[1-6][^>]*>(.*?)</h[1-6]>", body, re.I | re.S))
        for i, match in enumerate(headings):
            heading = re.sub(r"<[^>]+>", "", match[1])
            if not re.search(r"\b(theme|themes|topic|topics|subject matter|subject and purpose)\b", heading, re.I):
                continue
            end = headings[i + 1].start() if i + 1 < len(headings) else len(body)
            text = PlainText()
            text.feed(body[match.end():end])
            if text.paragraphs():
                themes[key] = text.paragraphs()[0]
                break
    target = SERVER / "qul-surah-themes.ts"
    target.write_text("// Generated by scripts/import-qul.py.\nexport default " +
                      json.dumps(themes, ensure_ascii=False, separators=(",", ":")) + ";\n",
                      encoding="utf-8")

def build_companion_texts():
    translations = QUL / "translation/saheeh-international"
    simple = archive_json(translations / "en-sahih-international-simple.json.zip")
    with_notes = archive_json(translations / "en-sahih-international-inline-footnotes.json.zip")
    transliterations = archive_json(
        QUL / "transliteration/english-transliteration-tajweed/english-transliteration-tajweed-simple.json.zip"
    )
    canonical = archive_json(
        QUL / "quran-script/kfgqpc-hafs-script-word-by-word/qpc-hafs-word-by-word.json.zip"
    )
    arabic = {}
    for key in sorted(canonical, key=location):
        surah, ayah, _ = location(key)
        text = canonical[key]["text"].strip()
        if not text.isdecimal():
            arabic.setdefault(f"{surah}:{ayah}", []).append(text)
    if not (simple.keys() == with_notes.keys() == transliterations.keys() == arabic.keys()) or len(simple) != 6236:
        raise ValueError("Bundled Companion sources have different ayah coverage")
    data = {}
    for key, words in arabic.items():
        notes = re.findall(r"\[\[(.*?)\]\]", with_notes[key]["t"], re.S)
        if not simple[key]["t"].strip() or not transliterations[key]["t"].strip() or not words:
            raise ValueError(f"Missing bundled verse data for {key}")
        data[key] = [
            " ".join(words),
            simple[key]["t"].strip(),
            transliterations[key]["t"].strip(),
            *[re.sub(r"\s+", " ", note).strip() for note in notes if note.strip()],
        ]
    payload = gzip.compress(json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0)
    SERVER.mkdir(parents=True, exist_ok=True)
    (SERVER / "qul-companion-texts.ts").write_text(
        "// Generated by scripts/import-qul.py.\nexport default " +
        json.dumps(base64.b64encode(payload).decode()) + ";\n", encoding="utf-8"
    )
    print(len(data), "ayahs indexed with Arabic, English, and transliteration")



def main():
    build_reader()
    base = QUL / "tafsir"
    build_tafsir("en", base / "tafsir-ibn-kathir-english/en-tafisr-ibn-kathir.json.zip")
    build_tafsir("ar", base / "tafsir-ibn-kathir-arabic/ar-tafsir-ibn-kathir.json.zip")
    build_surah_info()
    build_companion_texts()
    print("604 matched V4 page fonts and 6,236 ayahs verified")

if __name__ == "__main__":
    main()
