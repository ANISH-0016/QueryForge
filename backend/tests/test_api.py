import pytest
from fastapi.testclient import TestClient
from backend.main import app


@pytest.fixture(scope="module")
def api():
    with TestClient(app) as client:
        yield client


def test_contract_and_dataset(api):
    assert api.get("/api/health").json()["status"] == "online"
    stats = api.get("/api/stats").json()
    assert stats["words"] >= 10000 and stats["nodes"] > stats["words"]
    complete = api.get("/api/autocomplete/all", params={"prefix":" RE "}).json()
    assert complete["matches"] == len(complete["items"])
    assert all(i["word"].startswith("re") for i in complete["items"])
    assert complete["items"] == sorted(complete["items"], key=lambda i:(-i["popularity"],i["word"]))
    for k in [1,6,12,16]:
        cached = api.get("/api/autocomplete", params={"prefix":"re","limit":k}).json()
        assert cached["items"] == complete["items"][:k]
    assert api.get("/api/trie/trace?prefix=re").json()["cached"] == [i["word"] for i in complete["items"][:6]]


def test_context_preference_reset(api):
    def run(**extra):
        return api.post("/api/intelligence/rank",json={"prefix":"re","mode":"academic","limit":200,**extra}).json()["items"]
    before = run()
    assert before[0]["category"] == "academic"
    target = next(i for i in before if i["category"]=="general")
    after = run(preferences={target["word"]:5})
    updated = next(i for i in after if i["word"] == target["word"])
    assert updated["score"] == pytest.approx(target["score"] + .2)
    assert updated["popularity"] == target["popularity"]
    assert run(preferences={}) == before
    req = {"prefix":"re","mode":"academic","word":target["word"],"preferences":{target["word"]:5}}
    assert api.post("/api/ranking/explain",json=req).json()["suggestion"] == updated
    filtered = run(mode="intellicode",developer_only=True,language="python")
    assert filtered and all(i["language"]=="Python" and i["category"]=="developer" for i in filtered)


@pytest.mark.parametrize("workload,algorithm", [("all","trie"),("top-k","cached")])
def test_benchmark(api,workload,algorithm):
    data = {"prefix":"r","size":1000,"iterations":3,"limit":3,"workload":workload,"algorithms":["linear",algorithm]}
    res = api.post("/api/benchmark",json=data)
    assert res.status_code == 200
    baseline, indexed = res.json()["rows"]
    assert baseline["entries"] == 1000 and indexed["entries"] == 0
    assert baseline["matches"] == indexed["matches"]
    assert baseline["returned"] == indexed["returned"]
    assert indexed["nodes"] > 0 and indexed["index_bytes"] > 0


def test_validation(api):
    assert api.get("/api/autocomplete?limit=0").status_code == 422
    assert api.get("/api/autocomplete",params={"prefix":"a"*129}).status_code == 422
    assert api.post("/api/intelligence/rank",json={"prefix":"re","mode":"missing"}).status_code == 422
    assert api.post("/api/benchmark",json={"prefix":"re","size":1000000}).status_code == 422
    assert api.post("/api/benchmark",json={"prefix":"re","size":50,"algorithms":["trie"]}).status_code == 422
    assert api.post("/api/ranking/explain", json={"prefix":"re","word":"cat"}).status_code == 404


def test_trace_falls_back_above_capacity(api):
    payload = api.get("/api/trie/trace?prefix=re&limit=20").json()
    expected = api.get("/api/autocomplete?prefix=re&limit=20").json()
    assert payload["suggestions"] == [item["word"] for item in expected["items"]]
    assert payload["cached"] == []
    assert payload["events"][-1]["kind"] == "subtree"


def test_personalization_changes_order_without_changing_global_search(api):
    query = {"prefix": "re", "mode": "personalized", "limit": 6}
    before = api.post("/api/intelligence/rank", json=query).json()["items"]
    choice = before[1]["word"]
    after = api.post("/api/intelligence/rank", json={**query, "preferences": {choice: 5}}).json()["items"]
    assert after[0]["word"] == choice
    restored = api.post("/api/intelligence/rank", json={**query, "preferences": {}}).json()["items"]
    assert restored == before
    assert api.get("/api/autocomplete?prefix=re").json()["items"][0]["word"] == before[0]["word"]


def test_hook_labels_and_pairwise_explanation(api):
    params = {"prefix":"USE","mode":"intellicode","developer_only":True,"framework":"React","tag":"hook","limit":20}
    items = api.post("/api/intelligence/rank",json=params).json()["items"]
    assert {"useState","useEffect","useMemo","useCallback","useRef"} <= {i["display"] for i in items}
    a,b=items[:2]
    result=api.post("/api/ranking/explain",json={**params,"word":b["word"],"compare_word":a["word"]})
    assert f'{a["display"]} outranks {b["display"]}' in result.json()["explanation"]
