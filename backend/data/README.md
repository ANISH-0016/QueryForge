# QueryForge vocabulary

The bundled UTF-8 CSV has 60,000 unique entries. The application can load it offline. It includes 59,795 general terms, 139 developer terms and 66 academic terms.

## Provenance

The general vocabulary comes from the public-domain texts of Jane Austen’s *Pride and Prejudice* and Herman Melville’s *Moby-Dick*. The generator extracts the text inside each Project Gutenberg ebook’s start and end markers. Edition information and license details are available from [GITenberg’s Austen repository](https://github.com/GITenberg/Pride-and-Prejudice_1342) and [GITenberg’s Melville repository](https://github.com/GITenberg/Moby-Dick--Or-The-Whale_2701).

The generator counts case-insensitive ASCII alphabetic tokens of 2–30 letters and keeps forms appearing at least once in lowercase. A small exclusion list removes selected historical slurs, transcription fragments and unsuitable terms. The vocabulary reflects its literary sources, including archaic and nautical language. Descriptions on these rows state the observed corpus count.

`curated.csv` adds modern search terms, developer identifiers and academic vocabulary with hand-authored descriptions. Curated entries take precedence when a literary term has the same spelling. Identifiers use lowercase search keys. The language and framework fields record the example described, including capitalization such as `NumPy` and `React`.

## Popularity

**Popularity is a synthetic demonstration score.** Each literary term receives `1 + round(9999 × log(1 + count) / log(1 + peak_count))`. This preserves the corpus frequency ordering while compressing its long tail. Curated entries have editorial scores on the same 1–10,000 scale. The CSV contains no observed search traffic. Personal selections belong to the browser and do not update the CSV.

Rows are ordered by SHA-256 of the search key to distribute prefixes across benchmark subsets. Search ranking is independent of CSV row order.

## Rebuild

From the repository root, run `python backend/data/build_dataset.py` with Python 3.10 or later and internet access. The generator downloads the two source texts and verifies their SHA-256 hashes before extracting words. The checked-in CSV is sufficient for running the application and tests.

For an offline rebuild, supply `--source-dir DIRECTORY` with the verified inputs named `queryforge-austen.txt` and `queryforge-melville.txt`. The URLs and expected file hashes are in `build_dataset.py`.

Phase 1 adds 42,486 Princeton WordNet 3.0 lemmas from the [NLTK archive](https://github.com/nltk/nltk_data/blob/gh-pages/packages/corpora/wordnet.zip). The build selects by tagged sense counts and breaks selection ties by a stable hash. Their synthetic popularity is capped at 6,500 using 100 + 700 × log(1 + count), rounded. See the bundled WordNet license in the data directory. Offline regeneration also requires the verified wordnet.zip archive. Identifier display labels preserve curated casing. Pipe-separated tags support developer category filters.
