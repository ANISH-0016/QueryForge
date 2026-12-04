from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field

Prefix = Annotated[str, Field(max_length=128)]
Limit = Annotated[int, Field(ge=1, le=200)]
Mode = Literal["general", "intellicode", "academic", "personalized"]
Algorithm = Literal["linear", "trie", "cached"]


class Health(BaseModel):
    status: Literal["online"] = "online"


class Stats(BaseModel):
    words: int
    nodes: int
    capacity: int
    build_ms: float
    index_bytes: int
    max_popularity: int
    duplicates: int
    invalid: int
    categories: dict[str, int]
    languages: list[str]
    frameworks: list[str]
    tags: list[str]


class RankRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    prefix: Prefix
    limit: Limit = 6
    mode: Mode = "general"
    preferences: dict[Prefix, Annotated[int, Field(strict=True, ge=0, le=1000000)]] = Field(default_factory=dict, max_length=1000)
    language: Annotated[str, Field(max_length=80)] = ""
    framework: Annotated[str, Field(max_length=80)] = ""
    tag: Annotated[str, Field(max_length=80)] = ""
    developer_only: bool = False


class ExplainRequest(RankRequest):
    compare_word: Prefix = ""
    word: Annotated[str, Field(min_length=1, max_length=128)]


class Breakdown(BaseModel):
    popularity: float
    context: float
    preference: float


class Suggestion(BaseModel):
    display: str
    tags: tuple[str, ...]
    word: str
    popularity: int
    category: str
    description: str
    language: str
    framework: str
    score: float
    breakdown: Breakdown | None = None


class Results(BaseModel):
    prefix: str
    items: list[Suggestion]
    matches: int
    nodes: int
    entries: int
    elapsed_us: float
    strategy: str


class Explanation(BaseModel):
    suggestion: Suggestion
    explanation: str


class Event(BaseModel):
    step: int
    current_node: str
    character: str
    matches: int
    terminal: bool
    complete: bool
    kind: Literal["root", "visit", "miss", "cache", "subtree"]
    path: str
    detail: str


class Branch(BaseModel):
    path: str
    terminal: bool
    matches: int


class Trace(BaseModel):
    events: list[Event]
    subtree: list[Branch]
    matches: int
    nodes: int
    cached: list[str]
    suggestions: list[str]
    strategy: str


class BenchRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    prefix: Prefix
    size: int = Field(ge=1, le=100000)
    limit: Limit = 6
    iterations: int = Field(default=10, ge=1, le=100)
    workload: Literal["all", "top-k"] = "top-k"
    algorithms: list[Algorithm] = Field(default_factory=lambda: ["linear", "cached"], min_length=1,max_length=2)


class BenchRow(BaseModel):
    algorithm: Algorithm
    strategy: str
    median_us: float
    speedup: float | None
    entries: int
    nodes: int
    matches: int
    returned: int
    build_ms: float
    index_bytes: int


class BenchResult(BaseModel):
    size: int
    workload: str
    iterations: int
    rows: list[BenchRow]
