import os
from collections import Counter
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from .benchmark import Arena
from .engine import Trie, load_csv
from .models import (BenchRequest, BenchResult, ExplainRequest, Explanation, Health,
                     Limit, Prefix, RankRequest, Results, Stats, Trace)
from .ranking import explain, rank


@asynccontextmanager
async def lifespan(app: FastAPI):
    default = Path(__file__).parent / "data" / "words.csv"
    entries, invalid, duplicates = load_csv(Path(os.getenv("DATASET_PATH", default)))
    capacity = int(os.getenv("CACHE_CAPACITY", "12"))
    if not 1 <= capacity <= 200:
        raise ValueError("CACHE_CAPACITY must be between 1 and 200")
    trie = Trie(entries, capacity)
    stats = Stats(words=len(entries), nodes=trie.node_count, capacity=capacity, build_ms=trie.build_ms,
                  index_bytes=trie.index_bytes(), max_popularity=max(e.popularity for e in entries),
                  duplicates=duplicates, invalid=invalid, categories=Counter(e.category for e in entries),
                  languages=sorted({e.language for e in entries if e.language}),
                  tags=sorted({t for e in entries if e.category == "developer" for t in e.tags}),
                  frameworks=sorted({e.framework for e in entries if e.framework}))
    app.state.trie = trie
    app.state.entries = {e.word: e for e in entries}
    app.state.stats = stats
    app.state.arena = Arena(entries, trie, stats.index_bytes)
    yield


app = FastAPI(title="QueryForge", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in os.getenv(
    "CORS_ORIGINS","http://localhost:5173,http://127.0.0.1:5173").split(",")],
    allow_methods=["GET","POST"], allow_headers=["Content-Type"])


@app.get("/api/health", response_model=Health)
def health():
    return Health()


@app.get("/api/stats", response_model=Stats)
def stats():
    return app.state.stats


def ranked(request, complete=False):
    return rank(app.state.trie, app.state.entries, app.state.stats.max_popularity, request, complete)


@app.get("/api/autocomplete", response_model=Results, response_model_exclude_none=True)
def autocomplete(prefix: Prefix = "", limit: Limit = 6):
    return ranked(RankRequest(prefix=prefix, limit=limit))


@app.get("/api/autocomplete/all", response_model=Results, response_model_exclude_none=True)
def all_matches(prefix: Prefix = ""):
    return ranked(RankRequest(prefix=prefix), True)


@app.get("/api/trie/trace", response_model=Trace)
def trace(prefix: Prefix = "", limit: int = Query(6, ge=1, le=200)):
    return app.state.trie.generate_search_trace(prefix, limit)


@app.post("/api/benchmark", response_model=BenchResult)
def benchmark(request: BenchRequest):
    return app.state.arena.run(request)


@app.post("/api/intelligence/rank", response_model=Results, response_model_exclude_none=True)
def adaptive(request: RankRequest):
    return ranked(request)


@app.post("/api/ranking/explain", response_model=Explanation, response_model_exclude_none=True)
def explanation(request: ExplainRequest):
    return explain(request, app.state.entries, app.state.stats.max_popularity)
