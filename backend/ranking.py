from collections import Counter
from time import perf_counter_ns
from fastapi import HTTPException
from .engine import Entry, Trie, normalize
from .models import Breakdown, RankRequest, Results, Suggestion


def dominant_category(preferences, by_word):
    counts = Counter()
    for word, n in preferences.items():
        if word in by_word and n:
            counts[by_word[word].category] += n
    return min(counts, key=lambda k: (-counts[k], k)) if counts else None


def components(entry, request, maximum, preferred_category):
    target = {"academic": "academic", "intellicode": "developer", "personalized": preferred_category}.get(request.mode)
    return Breakdown(popularity=0.5 * entry.popularity / max(1, maximum),
                     context=0.3 * int(entry.category == target),
                     preference=0.2 * min(request.preferences.get(entry.word, 0), 5) / 5)


def suggestion(entry: Entry, parts=None):
    score = entry.popularity if parts is None else parts.popularity + parts.context + parts.preference
    return Suggestion(display=entry.display or entry.word, tags=entry.tags, word=entry.word, popularity=entry.popularity, category=entry.category,
                      description=entry.description, language=entry.language, framework=entry.framework,
                      score=score, breakdown=parts)


def allowed(entry, request):
    return ((not request.developer_only or entry.category == "developer")
            and (not request.tag or normalize(request.tag) in entry.tags)
            and (not request.language or normalize(entry.language) == normalize(request.language))
            and (not request.framework or normalize(entry.framework) == normalize(request.framework)))


def rank(trie: Trie, by_word, maximum, request: RankRequest, complete=False):
    start = perf_counter_ns()
    adaptive = request.mode != "general"
    filtered = request.tag or request.developer_only or request.language or request.framework
    found = trie.search(request.prefix, None if complete or adaptive or filtered else request.limit)
    if adaptive or filtered:
        entries = [e for e in found.items if allowed(e, request)]
        category = dominant_category(request.preferences, by_word)
        scored = [(e, components(e, request, maximum, category) if adaptive else None) for e in entries]
        if adaptive:
            scored.sort(key=lambda pair: (-(pair[1].popularity + pair[1].context + pair[1].preference), pair[0].word))
        count = len(scored)
        rows = [suggestion(e, parts) for e, parts in scored[:request.limit]]
        strategy = "adaptive subtree" if adaptive else "filtered subtree"
    else:
        rows = [suggestion(e) for e in found.items]
        count = found.matches
        strategy = found.strategy
    return Results(prefix=normalize(request.prefix), items=rows, matches=count, nodes=found.work.nodes,
                   entries=found.work.entries, elapsed_us=(perf_counter_ns()-start)/1000, strategy=strategy)


def explain(request, by_word, maximum):
    entry = by_word.get(normalize(request.word))
    if not entry or not entry.word.startswith(normalize(request.prefix)) or not allowed(entry, request):
        raise HTTPException(404, "Word is outside the matching set")
    parts = None if request.mode == "general" else components(entry, request, maximum, dominant_category(request.preferences, by_word))
    row = suggestion(entry, parts)
    detail = (f"Global popularity gives {entry.word} a score of {entry.popularity:,}. Alphabetical order resolves ties."
              if parts is None else
              f"{entry.word} scores {row.score:.4f}: {parts.popularity:.4f} from global popularity, "
              f"{parts.context:.4f} from category relevance and {parts.preference:.4f} from your selections.")
    if request.compare_word and normalize(request.compare_word) != entry.word:
        other = explain(request.model_copy(update={"word": request.compare_word, "compare_word": ""}), by_word, maximum)["suggestion"]
        first, second = sorted([row, other], key=lambda item: (-item.score, item.word))
        reason = (f"its score is higher ({first.score:.4f} versus {second.score:.4f})"
                  if first.score != second.score else "their scores tie and its word comes first alphabetically")
        detail += f" {first.display} outranks {second.display} because {reason}."
    return {"suggestion": row, "explanation": detail}
