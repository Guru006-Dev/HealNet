"""Index persistence tests. The two ML models are stubbed, so no model download is needed."""
import importlib
import sys
import types

import numpy as np
import pytest
from fastapi.testclient import TestClient


class FakeModel:
    def __init__(self, name):
        pass

    def encode(self, texts):
        return np.array([np.random.default_rng(list(t.encode())).random(384) for t in texts])


@pytest.fixture
def start(tmp_path, monkeypatch):
    """Returns a function that (re)starts the service against the same index file."""
    monkeypatch.setitem(sys.modules, "sentence_transformers", types.SimpleNamespace(SentenceTransformer=FakeModel))
    monkeypatch.setitem(sys.modules, "whisper", types.SimpleNamespace(load_model=lambda name: None))
    monkeypatch.setenv("AI_INDEX_FILE", str(tmp_path / "data" / "index.npz"))

    def _start():
        sys.modules.pop("main", None)
        return TestClient(importlib.import_module("main").app)

    return _start


def search(client, text):
    return [r["experience_id"] for r in client.post("/search", json={"text": text}).json()["results"]]


def test_index_survives_restart(start):
    client = start()
    assert search(client, "migraine") == []
    client.post("/index", json={"text": "migraine", "experience_id": "a1"}).raise_for_status()
    client.post("/index", json={"text": "asthma", "experience_id": "b2"}).raise_for_status()

    client = start()
    assert search(client, "asthma") == ["b2", "a1"]

    # Entries added after a restart line up with their own ids.
    client.post("/index", json={"text": "fracture", "experience_id": "c3"}).raise_for_status()
    assert search(start(), "fracture")[0] == "c3"
