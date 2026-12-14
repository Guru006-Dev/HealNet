"""Index persistence tests. The two ML models are stubbed, so no model download is needed."""
import importlib
import sys
import types

import numpy as np
import pytest
from fastapi.testclient import TestClient


WORDS = ["migraine", "headache", "asthma", "fracture"]


class FakeModel:
    """Unit vectors like the real model: texts sharing words are close, others are far apart."""

    def __init__(self, name):
        pass

    def encode(self, texts):
        vectors = np.zeros((len(texts), 384))
        for row, text in zip(vectors, texts):
            for word in text.split():
                row[WORDS.index(word)] = 1
        return vectors / np.linalg.norm(vectors, axis=1, keepdims=True)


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
    assert search(client, "asthma") == ["b2"]

    # Entries added after a restart line up with their own ids.
    client.post("/index", json={"text": "fracture", "experience_id": "c3"}).raise_for_status()
    assert search(start(), "fracture") == ["c3"]


def add(client, text, experience_id):
    client.post("/index", json={"text": text, "experience_id": experience_id}).raise_for_status()


def test_closest_first_and_unrelated_left_out(start):
    client = start()
    add(client, "asthma", "far")
    add(client, "migraine headache", "near")
    add(client, "migraine", "exact")
    assert search(client, "migraine") == ["exact", "near"]


def test_indexing_again_replaces_the_old_entry(start):
    client = start()
    add(client, "migraine", "a1")
    add(client, "fracture", "b2")
    add(client, "asthma", "a1")
    client = start()
    assert search(client, "migraine") == []
    assert search(client, "asthma") == ["a1"]
    assert search(client, "fracture") == ["b2"]


def test_deleted_entries_are_gone_after_restart(start):
    client = start()
    add(client, "migraine", "a1")
    add(client, "asthma", "b2")
    assert client.delete("/index/a1").status_code == 200
    assert client.delete("/index/never-indexed").status_code == 200
    client = start()
    assert search(client, "migraine") == []
    assert search(client, "asthma") == ["b2"]


def test_batch_adds_and_replaces(start):
    client = start()
    add(client, "migraine", "a1")
    items = [{"text": "fracture", "experience_id": "a1"}, {"text": "asthma", "experience_id": "b2"}]
    client.post("/index/batch", json=items).raise_for_status()
    assert client.post("/index/batch", json=[]).status_code == 200
    assert search(client, "migraine") == []
    assert search(client, "fracture") == ["a1"]
    assert search(client, "asthma") == ["b2"]


def test_removing_the_last_entry(start):
    client = start()
    add(client, "migraine", "a1")
    client.delete("/index/a1").raise_for_status()
    client = start()
    assert search(client, "migraine") == []
    add(client, "asthma", "b2")
    assert search(client, "asthma") == ["b2"]
