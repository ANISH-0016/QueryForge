"""Rebuild the bundled CSV using Python's standard library and verified source texts."""

import argparse
import io
import zipfile
import csv
import hashlib
import math
import re
from collections import Counter
from pathlib import Path
from urllib.request import urlopen

HERE = Path(__file__).resolve().parent
SOURCES = [
    ("austen", "GITenberg/Pride-and-Prejudice_1342/master/1342-0.txt",
     "48e0522844402a86a3ea98f0947ba85ea54838db3c59022299298ed968a5a163"),
    ("melville", "GITenberg/Moby-Dick--Or-The-Whale_2701/master/2701-0.txt",
     "baf9b04fcf6e0008f30eaaa6697277751448c1070b20175e0082f28cbb161fd3"),
]
COLUMNS = ["word", "popularity", "category", "description", "language", "framework", "tags"]
# Exclude contractions split into suffixes, editorial abbreviations, and period slurs.
EXCLUDED = set("""
    tis twas twere twould twill tls ll ve re es em th st nd rd tm ed
    gutenberg llc ebook lubberly niggard niggardly dago dagos squaw squaws
    negro negroes nigger niggers mulatto mulattoes injun injuns savage savages
    whore whores whoring harlot harlots bastard bastards damn damned damnation
    faggot faggots fag fags slut sluts wench wenches queer queers heathen heathens
    dick dicks sperm spermaceti spermy spermatic spermaceties arse arsesh
""".split())


def source_text(label, location, checksum, source_dir):
    if source_dir:
        raw = (source_dir / f"queryforge-{label}.txt").read_bytes()
    else:
        with urlopen(f"https://raw.githubusercontent.com/{location}", timeout=60) as response:
            raw = response.read()
    if hashlib.sha256(raw).hexdigest() != checksum:
        raise ValueError(f"{label} source digest differs from the published input")
    body = re.search(
        r"^\*\*\* START OF THIS PROJECT GUTENBERG EBOOK .*?\*\*\*(.*?)"
        r"^\*\*\* END OF THIS PROJECT GUTENBERG EBOOK",
        raw.decode("utf-8-sig"), re.MULTILINE | re.DOTALL,
    )
    if not body:
        raise ValueError(f"Could not identify the body of {label}")
    return body.group(1)


def extend_wordnet(rows, source_dir):
    url = "https://raw.githubusercontent.com/nltk/nltk_data/gh-pages/packages/corpora/wordnet.zip"
    if source_dir:
        raw = (source_dir / "wordnet.zip").read_bytes()
    else:
        with urlopen(url, timeout=60) as response:
            raw = response.read()
    if hashlib.sha256(raw).hexdigest() != "cbda5ea6eef7f36a97a43d4a75f85e07fccbb4f23657d27b4ccbc93e2646ab59":
        raise ValueError("WordNet archive digest mismatch")
    counts = Counter()
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        for line in archive.read("wordnet/index.sense").decode("ascii").splitlines():
            sense, _, _, count = line.split()
            word = sense.partition("%")[0]
            if re.fullmatch("[a-z]{2,30}", word) and word not in EXCLUDED and word not in rows:
                counts[word] += int(count)
    for word, count in sorted(counts.items(), key=lambda pair: (-pair[1], hashlib.sha256(pair[0].encode()).digest())):
        if len(rows) >= 60000:
            break
        rows[word] = [word, min(6500, 100 + round(700 * math.log1p(count))), "general",
                      "English lemma from Princeton WordNet 3.0.", "", "", "wordnet"]


def generate(source_dir):
    counts = Counter()
    lowercase_forms = set()
    for label, location, digest in SOURCES:
        body = source_text(label, location, digest, source_dir)
        for token in re.findall(r"\b[a-zA-Z]{2,30}\b", body):
            key = token.lower()
            counts[key] += 1
            if token.islower():
                lowercase_forms.add(key)

    def eligible(word):
        return word not in EXCLUDED and not re.fullmatch(r"[ivxlcdm]+", word)

    words = sorted((w for w in lowercase_forms if eligible(w)), key=lambda w: (-counts[w], w))
    peak = max(counts[w] for w in words)
    rows = {}
    for word in words:
        count = counts[word]
        score = 1 + round(9999 * math.log1p(count) / math.log1p(peak))
        occurrences = "occurrence" if count == 1 else "occurrences"
        rows[word] = [word, score, "general", f"{count} {occurrences} in the literary corpus.", "", "", ""]

    seen = set()
    with (HERE / "curated.csv").open(encoding="utf-8", newline="") as file:
        reader = csv.DictReader(file)
        assert reader.fieldnames == COLUMNS
        for row in reader:
            word = row["word"].strip().casefold()
            assert word == word.casefold().strip() and word and word not in seen
            assert None not in row and all(value is not None for value in row.values()), row
            assert 1 <= int(row["popularity"]) <= 10000 and row["description"], row
            assert row["category"] in {"general", "developer", "academic"}, row
            rows[word] = [row[column] for column in COLUMNS]
            seen.add(word)
    extend_wordnet(rows, source_dir)
    assert len(rows) >= 50000

    # Stable mixed order makes prefix-independent benchmark samples representative.
    keys = sorted(rows, key=lambda key: hashlib.sha256(key.encode()).digest())
    with (HERE / "words.csv").open("w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(COLUMNS)
        writer.writerows(rows[key] for key in keys)
    print(f"{len(rows):,} unique terms", dict(Counter(row[2] for row in rows.values())))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, help="Directory containing verified queryforge-{austen,melville}.txt")
    generate(parser.parse_args().source_dir)
