# QueryForge 3.0 — The Living Lexicon

QueryForge is a prefix autocomplete workbench built for the Polaris School of Technology hackathon. A FastAPI service indexes **60,000 unique terms** at startup. A React frontend lets you search that index, inspect individual lookups, compare algorithms, and teach a browser-local ranking profile.

## Run locally

Use Python 3.11 or newer and Node.js 22.12 or newer. The bundled CSV and fonts work offline after dependency installation. From the repository root, start the API in one terminal.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

On macOS or Linux use `.venv/bin/python` in place of the Windows interpreter path. In a second terminal, start the frontend.

```sh
cd frontend
npm ci
npm run dev
```

Open [Search Studio](http://127.0.0.1:5173). Vite forwards `/api` to port 8000. The [interactive API reference](http://127.0.0.1:8000/docs) includes the request and response schemas. The frontend uses the WebAssembly distribution of Rollup for compatibility with Windows native-module execution controls.

## Hackathon walkthrough

| Route | Try it |
| --- | --- |
| Search Studio · `/` | Type `re`, inspect ranked words and node visits, then select an entry using Down and Enter. Switch between General and Academic to see context affect the order. The slash key focuses the prefix field. |
| IntelliCode Search · `/intellicode` | Search `re`, filter by JavaScript and React, and select a result for its technical description. |
| Algorithm X-Ray · `/xray` | Step from the root through `r` and `re` to the cache read. Replay at a different speed or try a missing prefix. The subtree preview shows up to 24 real nodes independently of the visit counter. |
| Performance Arena · `/arena` | Run a Top-K benchmark for `re`, then switch to All matches. Compare the returned count, visited nodes, checked entries, median time, and extra index memory. |
| Intelligence Lab · `/intelligence` | Inspect the score for `request`, record a selection with the check button, then inspect its new score. Reload to verify persistence. Reset learning clears the profile and recent selections. |

## Data and indexing

The loader strips surrounding whitespace, case-folds words, accepts optional metadata, checks allowed categories and rejects invalid popularity values. Among duplicate keys the highest-popularity record wins. Equal-popularity duplicates retain the first row. Dataset statistics expose invalid and duplicate counts.

The bundled CSV contains 59,795 general terms, 139 developer terms and 66 academic terms. **Popularity is a synthetic demonstration score.** The general vocabulary uses counts from two literary texts, and curated terms use editorial scores. Source hashes, extraction rules and regeneration instructions are in the [dataset notes](backend/data/README.md).

Each Trie node contains a character-to-child map, a terminal entry reference with its normalized word identifier and popularity, a matching-term count, and a bounded list of globally ranked entries. The loader builds the index once per server process. Ranking sorts by descending popularity, then ascending normalized word. General search copies up to K references from the located prefix node. Limits above cache capacity trigger complete subtree traversal, sorting, and slicing. An empty API prefix addresses the root. Search Studio waits for typed input.

For prefix length P, K results, V subtree nodes, M matches and N dictionary entries:

| Operation | Query work |
| --- | --- |
| Cached Top-K | O(P + K) |
| Complete Trie retrieval | O(P + V + M log M) |
| Linear search | N prefix checks, then O(M log M) sorting. Each prefix check can compare up to P characters. |

Search metrics count root and child node visits separately from full-dictionary entry checks. Prefix matching, retrieval, scoring and result construction contribute to Studio latency. Network transit and JSON serialization are excluded. X-Ray records the root, successful edges, a failed edge when present, and the cache read or subtree-ranking operation.

## Ranking and preferences

General mode uses raw global popularity. Each adaptive mode scores **every matching term that passes the active filters**.

```text
score = 0.5 × (popularity / global maximum)
      + 0.3 × category relevance
      + 0.2 × min(selection count, 5) / 5
```

Category relevance is 1 for the target category and 0 otherwise. Academic targets academic terms and IntelliCode targets developer terms. Personalized mode targets the category with the most accumulated selections. A fresh profile has no target category. Alphabetical order resolves category and final score ties. The API returns each weighted contribution, and the explanation endpoint uses the same calculation.

The browser stores counts for up to 1,000 distinct words and the eight most recent unique selections. Ranking requests send this local profile to the API for that request. Selection and reset leave the underlying vocabulary and global scores intact.

## Benchmark interpretation

The Arena compares linear scan with an uncached Trie for all matches, or with the cached Trie for Top-K. Both algorithms use the same input sample, normalization, ranking and limit. A limit above cache capacity exercises the cached implementation's complete-subtree fallback. The benchmark checks the returned ordered records for equivalence before timing. Smaller datasets use deterministic samples from one seeded shuffle.

Each selected algorithm gets one warm-up call followed by the requested number of measured calls using Python's monotonic performance counter. The reported median includes result retrieval and excludes API, serialization, charting, and index construction. Speedup divides the linear median by the selected algorithm's median when the baseline is present. Timings depend on the host and workload.

Index build time includes ordering entries for insertion and constructing nodes and caches. Approximate index memory sums the shallow sizes of nodes, child dictionaries and suggestion lists, excluding shared strings, vocabulary records, allocator overhead and the baseline dataset. The full search Trie is reused for full-size cached runs. Benchmark-only indexes are reused for the most recent dataset size. Benchmark runs are serialized. A larger cache trades memory and preprocessing for faster retrieval at larger K.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Startup readiness |
| GET | `/api/stats` | Corpus size, index metadata, categories and filters |
| GET | `/api/autocomplete?prefix=re&limit=6` | Globally ranked Top-K |
| GET | `/api/autocomplete/all?prefix=re` | Every matching term, ranked |
| GET | `/api/trie/trace?prefix=re` | Execution events, output and a bounded subtree preview |
| POST | `/api/intelligence/rank` | Adaptive scoring, preference counts and optional filters |
| POST | `/api/ranking/explain` | Weighted components and deterministic explanation for a word |
| POST | `/api/benchmark` | Equivalent-workload timing and operation counts |

Query limits range from 1 to 200. Benchmarks accept 1–100 iterations and up to 100,000 available entries. A replacement CSV can be supplied with `DATASET_PATH`. Memory and startup time depend on how many prefixes its words share.

## Tests and production build

From the root with the Python environment activated, run the backend suite.

```sh
python -m pytest backend/tests -q
```

In `frontend`, install the browser once and run the browser journeys plus the production build.

```sh
npx playwright install chromium
npm run test:e2e
npm run build
```

Playwright starts the API and Vite or reuses running development services. Activate the backend virtual environment first or set `QUERYFORGE_PYTHON` to its interpreter. Set `PLAYWRIGHT_CHANNEL=chrome` to use installed Google Chrome. The tests exercise the actual CSV, API, browser storage, keyboard interactions, filters, replay controls, benchmarks and small-screen navigation.

## Deploy to Render and Vercel

### Local API + frontend startup

The API is FastAPI on port `8000`; the Vite development server is on port `5173`.
From the repository root, run:

    .\\scripts\\start-dev.ps1

The frontend's Vite proxy forwards `/api/*` to `http://127.0.0.1:8000`. For a deployed
frontend, set `VITE_API_BASE_URL` to the public FastAPI origin (without `/api`). The
proxy is development-only and cannot reach a local backend from Vercel.

1. Push this monorepo to a Git provider available to both hosting accounts.
2. In Render, create a Blueprint from the repository using the root [render.yaml](render.yaml). Set `CORS_ORIGINS` to the intended frontend origin. The service installs `backend/requirements.txt`, starts Uvicorn on Render's assigned port, and serves the bundled CSV. Verify `/api/health` and `/api/stats` on its HTTPS origin. [Render FastAPI guide](https://render.com/docs/deploy-fastapi)
3. In Vercel, import the same repository, select **frontend** as the root directory, and set `VITE_API_BASE_URL` to the HTTPS origin of the Render API without an `/api` suffix. Build with `npm run build` and serve `dist`. The included [Vercel configuration](frontend/vercel.json) supports direct navigation to every route. Redeploy after changing a Vite environment variable. [Vercel Vite guide](https://vercel.com/docs/frameworks/frontend/vite)
4. Set Render's `CORS_ORIGINS` to the exact deployed Vercel origin. Additional authorized origins can be comma-separated. Open the deployed Studio, search for `re`, and run a benchmark to verify the connection.

[Backend environment example](backend/.env.example) · [Frontend environment example](frontend/.env.example)

Phase 1 adds 42,486 Princeton WordNet 3.0 lemmas from the [NLTK archive](https://github.com/nltk/nltk_data/blob/gh-pages/packages/corpora/wordnet.zip). The build selects by tagged sense counts and breaks selection ties by a stable hash. Their synthetic popularity is capped at 6,500 using 100 + 700 × log(1 + count), rounded. See the bundled WordNet license in the data directory. Offline regeneration also requires the verified wordnet.zip archive. Identifier display labels preserve curated casing. Pipe-separated tags support developer category filters.

## The five environments

The Index links the Archive (prefix search), Terminal (symbol lookup), Machine (trace replay), Arena (measured benchmarks), and Observatory (ranking experiments). Each view uses the same in-memory dictionary. The Archive's stippled engraving and the Arena's pixel vehicles are original procedural artwork.

In the Machine, each keycap represents a backend event. Scrub the timeline to inspect the current node. The child selector shows a bounded sample of actual outgoing edges and their matching-word counts. Selecting a child starts a lookup for that prefix.

In the Arena, configure an equivalent workload and run the benchmark. The replay uses one linear clock scaled so the longest measured median takes 3.2 seconds on screen. Scrubbing changes the replay position only. Medians within 5% are described as close; this display tolerance is not a statistical significance test. Reduced-motion users start with the measured finish state.

