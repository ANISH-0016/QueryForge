"""Immutable-after-build prefix index shared by all QueryForge routes."""
from __future__ import annotations

import csv
import sys
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path
from time import perf_counter_ns


def normalize(text: str) -> str:
    return text.strip().casefold()


@dataclass(frozen=True, slots=True)
class Entry:
    word: str
    popularity: int
    category: str = "general"
    description: str = ""
    language: str = ""
    framework: str = ""
    display: str = ""
    tags: tuple[str, ...] = ()


def load_csv(path: Path) -> tuple[list[Entry], int, int]:
    records: dict[str, Entry] = {}
    invalid = duplicates = 0
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        required = {"word", "popularity"}
        if not required.issubset(reader.fieldnames or ()):
            raise ValueError(f"Dataset requires columns {sorted(required)}")
        for row in reader:
            try:
                word = normalize(row["word"])
                popularity = int(row["popularity"])
                category = normalize(row.get("category") or "general") or "general"
                description = (row.get("description") or "").strip()
                if (not word or len(word) > 128 or not word.isprintable()
                        or not 0 <= popularity <= 2**31 - 1
                        or None in row):
                    raise ValueError
                entry = Entry(word, popularity, category, description,
                              (row.get("language") or "").strip(), (row.get("framework") or "").strip(),
                              row["word"].strip() if row["word"].strip() != word else "",
                              tuple(sorted({normalize(t) for t in (row.get("tags") or "").split("|") if t.strip()})))
            except (AttributeError, TypeError, ValueError):
                invalid += 1
                continue
            previous = records.get(word)
            if previous:
                duplicates += 1
            if previous is None or entry.popularity > previous.popularity:
                records[word] = entry
    if not records:
        raise ValueError("Dataset contains no valid entries")
    return list(records.values()), invalid, duplicates


def order(entry: Entry):
    return -entry.popularity, entry.word


@dataclass(slots=True)
class Node:
    children: dict[str, Node] = field(default_factory=dict)
    terminal: Entry | None = None
    top: list[Entry] = field(default_factory=list)
    count: int = 0


@dataclass(slots=True)
class Work:
    nodes: int = 0
    entries: int = 0


@dataclass(slots=True)
class Search:
    items: list[Entry]
    matches: int
    work: Work
    strategy: str


class Trie:
    def __init__(self, entries=(), capacity=12):
        if capacity < 0:
            raise ValueError("Cache capacity must be nonnegative")
        self.capacity = capacity
        self.root = Node()
        self.entries = []
        self.node_count = 1
        start = perf_counter_ns()
        # In rank order, most cache updates are constant-time appends or skips.
        for entry in sorted(entries, key=order):
            self.insert(entry)
        self.build_ms = (perf_counter_ns() - start) / 1e6

    def insert(self, entry: Entry):
        if normalize(entry.word) != entry.word or not entry.word:
            raise ValueError("Insert requires a normalized, nonempty word")
        node = self.root
        path = [node]
        for char in entry.word:
            if char not in node.children:
                node.children[char] = Node()
                self.node_count += 1
            node = node.children[char]
            path.append(node)
        if node.terminal:
            raise ValueError(f"Duplicate word: {entry.word}")
        node.terminal = entry
        self.entries.append(entry)
        for branch in path:
            branch.count += 1
            if not self.capacity:
                continue
            if len(branch.top) == self.capacity and order(entry) >= order(branch.top[-1]):
                continue
            branch.top.append(entry)
            if len(branch.top) > 1 and order(entry) < order(branch.top[-2]):
                branch.top.sort(key=order)
            del branch.top[self.capacity:]

    def locate(self, prefix: str, work: Work, events: list | None = None):
        node = self.root
        work.nodes += 1
        if events is not None:
            events.append(dict(step=1, current_node="", character="", matches=node.count, terminal=bool(node.terminal), complete=False, kind="root", path="", detail="Visited the root node"))
        prefix = normalize(prefix)
        for pos, char in enumerate(prefix):
            parent = node
            node = parent.children.get(char)
            if node is None:
                if events is not None:
                    events.append(dict(step=len(events)+1, current_node=prefix[:pos], character=char, matches=parent.count, terminal=bool(parent.terminal), complete=True, kind="miss", path=prefix[:pos+1], detail=f"No edge for '{char}'"))
                return None
            work.nodes += 1
            if events is not None:
                events.append(dict(step=len(events)+1, current_node=prefix[:pos+1], character=char, matches=node.count, terminal=bool(node.terminal), complete=False, kind="visit", path=prefix[:pos+1], detail=f"Followed edge '{char}'"))
        return node

    def search(self, prefix: str, limit: int | None = None, events: list | None = None) -> Search:
        work = Work()
        root = self.locate(prefix, work, events)
        if not root:
            return Search([], 0, work, "prefix miss")
        if limit is not None and limit <= self.capacity:
            if events is not None:
                events.append(dict(step=len(events)+1, current_node=normalize(prefix), character="", matches=root.count, terminal=bool(root.terminal), complete=True, kind="cache", path=normalize(prefix),
                                   detail=f"Read {min(limit, root.count)} ranked entries from the node cache"))
            return Search(root.top[:limit], root.count, work, "cached top-k")
        items = []
        stack = [root]
        while stack:
            node = stack.pop()
            if node.terminal:
                items.append(node.terminal)
            work.nodes += len(node.children)
            stack.extend(node.children.values())
        items.sort(key=order)
        if events is not None:
            events.append(dict(step=len(events)+1, current_node=normalize(prefix), character="", matches=root.count, terminal=bool(root.terminal), complete=True, kind="subtree", path=normalize(prefix),
                               detail=f"Visited the matching subtree and sorted {len(items)} words"))
        return Search(items[:limit], root.count, work, "subtree traversal")

    def insert_word(self, word, popularity):
        key = normalize(word)
        if not key or len(key) > 128 or not key.isprintable() or type(popularity) is not int or not 0 <= popularity <= 2**31-1:
            raise ValueError("Invalid word or popularity")
        self.insert(Entry(key, popularity, display=word.strip()))

    def find_prefix_node(self, prefix):
        return self.locate(prefix, Work())

    def search_all(self, prefix):
        return self.search(prefix)

    def search_top_k(self, prefix, limit):
        if limit < 1:
            raise ValueError("Limit must be positive")
        return self.search(prefix, limit)

    def linear_search(self, prefix, limit=None):
        return linear(self.entries, prefix, limit)

    def get_index_statistics(self):
        return dict(words=self.root.count, nodes=self.node_count, capacity=self.capacity,
                    build_ms=self.build_ms, index_bytes=self.index_bytes())

    def generate_search_trace(self, prefix, limit=6):
        events = []
        result = self.search(prefix, limit, events)
        return dict(events=events, subtree=self.preview(prefix), matches=result.matches,
                    nodes=result.work.nodes, strategy=result.strategy,
                    suggestions=[e.word for e in result.items],
                    cached=[e.word for e in result.items] if result.strategy == "cached top-k" else [])

    def preview(self, prefix: str, bound=24):
        node = self.locate(prefix, Work())
        if node is None:
            return []
        queue = deque([(normalize(prefix), node)])
        output = []
        while queue and len(output) < bound:
            path, branch = queue.popleft()
            output.append(dict(path=path, terminal=branch.terminal is not None, matches=branch.count))
            for char in sorted(branch.children):
                if len(output) + len(queue) >= bound:
                    break
                queue.append((path + char, branch.children[char]))
        return output

    def index_bytes(self):
        total = 0
        stack = [self.root]
        while stack:
            node = stack.pop()
            total += sys.getsizeof(node) + sys.getsizeof(node.top) + sys.getsizeof(node.children)
            stack.extend(node.children.values())
        return total


def linear(entries: list[Entry], prefix: str, limit: int | None = None):
    prefix = normalize(prefix)
    matches = [e for e in entries if e.word.startswith(prefix)]
    matches.sort(key=order)
    return Search(matches[:limit], len(matches), Work(entries=len(entries)), "linear scan")
