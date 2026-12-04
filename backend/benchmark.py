from functools import partial
from random import Random
from statistics import median
from threading import Lock
from time import perf_counter_ns
from fastapi import HTTPException
from .engine import Trie, linear
from .models import BenchRequest, BenchResult, BenchRow


class Arena:
    def __init__(self, entries, trie, main_bytes):
        self.entries = entries
        self.trie = trie
        self.main_bytes = main_bytes
        self.sample_order = entries.copy()
        Random(41).shuffle(self.sample_order)
        self.lock = Lock()
        self.size = 0
        self.subset = []
        self.indexes = {}

    def run(self, request: BenchRequest):
        if request.size > len(self.entries):
            raise HTTPException(422, "Dataset size exceeds the number of indexed words")
        allowed = {"linear", "cached" if request.workload == "top-k" else "trie"}
        if not set(request.algorithms) <= allowed or len(set(request.algorithms)) != len(request.algorithms):
            raise HTTPException(422, "Select distinct algorithms appropriate to the workload")
        with self.lock:
            return self._measure(request)

    def _measure(self, request):
        if request.size != self.size:
            self.size = request.size
            self.subset = self.entries if self.size == len(self.entries) else self.sample_order[:self.size]
            self.indexes = {}
        limit = request.limit if request.workload == "top-k" else None
        rows = []
        reference = None
        for name in request.algorithms:
            build_ms, index_bytes = 0, 0
            if name == "linear":
                query = partial(linear, self.subset, request.prefix, limit)
            else:
                if name not in self.indexes:
                    if name == "cached" and self.subset is self.entries:
                        index, index_bytes = self.trie, self.main_bytes
                    else:
                        index = Trie(self.subset, self.trie.capacity if name == "cached" else 0)
                        index_bytes = index.index_bytes()
                    self.indexes[name] = index, index_bytes
                index, index_bytes = self.indexes[name]
                build_ms = index.build_ms
                query = partial(index.search, request.prefix, limit)
            warm = query()
            if reference is not None and warm.items != reference:
                raise RuntimeError("Equivalent benchmark workloads produced different results")
            reference = warm.items
            samples = []
            for _ in range(request.iterations):
                start = perf_counter_ns()
                result = query()
                samples.append((perf_counter_ns() - start) / 1000)
            rows.append(BenchRow(algorithm=name, strategy=result.strategy, median_us=median(samples),
                                 speedup=None, entries=result.work.entries, nodes=result.work.nodes,
                                 matches=result.matches, returned=len(result.items),
                                 build_ms=build_ms, index_bytes=index_bytes))
        baseline = next((r.median_us for r in rows if r.algorithm == "linear"), None)
        for row in rows:
            if baseline is not None and row.median_us:
                row.speedup = baseline / row.median_us
        return BenchResult(size=self.size, workload=request.workload, iterations=request.iterations, rows=rows)
