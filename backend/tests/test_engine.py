import pytest
from backend.engine import Entry, Trie, Work, linear, load_csv


@pytest.fixture
def words():
    return [Entry(w, n) for w, n in (("react", 8), ("read", 8), ("re", 3), ("relay", 9), ("cat", 7))]


def test_insert_and_locate(words):
    trie = Trie(capacity=2)
    for e in words:
        trie.insert(e)
    assert trie.locate(" RE ", Work()).terminal.word == "re"
    assert trie.locate("r", Work()).terminal is None
    assert trie.locate("remote", Work()) is None
    with pytest.raises(ValueError):
        trie.insert(words[0])
    assert trie.root.count == len(words)


@pytest.mark.parametrize("prefix", ["", "RE", " re ", "rea", "relay", "x", "cate"])
@pytest.mark.parametrize("limit", [1, 2, 3, 12, None])
def test_equivalent(words, prefix, limit):
    trie = Trie(words, capacity=2)
    expected = linear(words, prefix, limit)
    actual = trie.search(prefix, limit)
    assert (actual.items, actual.matches) == (expected.items, expected.matches)
    if prefix.strip().lower() == "re" and limit == 2:
        assert [e.word for e in actual.items] == ["relay", "react"]
        assert actual.work.nodes == 3 and actual.work.entries == 0


def test_out_of_order_cache(words):
    trie = Trie(capacity=3)
    for word in words:
        trie.insert(word)
    assert trie.search("re", 3).items == linear(words, "re", 3).items


def test_loader(tmp_path):
    path = tmp_path / "input.csv"
    path.write_text("word,popularity,category,description\n React ,4,developer,One\nreact,9,developer,Two\nabc,-1,general,X\nbad,xyz,general,X\n")
    words, invalid, duplicates = load_csv(path)
    assert (invalid, duplicates) == (2, 1)
    assert words == [Entry("react", 9, "developer", "Two")]


def test_trace(words):
    trie = Trie(words)
    events = []
    result = trie.search(" RE ", 2, events)
    assert [e["kind"] for e in events] == ["root", "visit", "visit", "cache"]
    assert [e["path"] for e in events] == ["", "r", "re", "re"]
    assert result.work.nodes == 3
    events = []
    trie.search("rez", 2, events)
    assert events[-1]["kind"] == "miss"
    assert events[-1]["current_node"] == "re"
    assert events[-1]["matches"] == 4 and events[-1]["terminal"]
    assert len(trie.preview("", 3)) == 3


def test_phase1_public_engine_and_sparse_schema(tmp_path):
    source = tmp_path / "dictionary.csv"
    source.write_text("word,popularity\nC++,5\nC#,5\nuseState,10\n")
    entries, invalid, duplicates = load_csv(source)
    assert (invalid, duplicates) == (0, 0)
    index = Trie(entries, capacity=1)
    index.insert_word("useRef", 11)
    assert index.find_prefix_node(" UsE ").count == 2
    assert [e.display for e in index.search_top_k("use",2).items] == ["useRef","useState"]
    assert index.search_all("c").items == index.linear_search("c").items
    assert index.get_index_statistics()["words"] == 4
    trace = index.generate_search_trace("c++",1)
    assert [e["step"] for e in trace["events"]] == list(range(1,6))
    assert trace["events"][-1]["complete"] and trace["events"][-1]["terminal"]
