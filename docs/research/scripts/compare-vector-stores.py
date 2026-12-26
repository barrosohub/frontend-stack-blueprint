"""Compares vector stores with the same data, filters, and questions.

Behind a table in stack/vector-search.md. One store for each run, and nothing else on the machine:
    uv run --python 3.13 --with lancedb==0.42.1,numpy,requests,'psycopg[binary]' \\
        compare-vector-stores.py <sqlite|pgvector|qdrant|lancedb|milvus> <random|clustered>

100,000 vectors of 384 numbers. Customer 1 has 50,000, customer 2 has 2,000, and 96 others have 500 each. "random" is
the worst case. "clustered" has 200 subjects, which is easier than real texts. The truth is the exact search in numpy.

WORK is a directory for the files. The servers need PG_URL, QDRANT_URL, or MILVUS_URL, and PG_NAME, QDRANT_NAME, or
MILVUS_NAME with the name of the container, to read its memory. Use an empty database.
"""

import os
import resource
import shutil
import sqlite3
import statistics
import subprocess
import sys
import time
from datetime import timedelta

import numpy as np

STORE, DATA = sys.argv[1], sys.argv[2]
ROWS, SIZE, ASKED, LIMIT = 100_000, 384, 30, 10
WORK = os.environ.get("WORK", "vector-stores")
os.makedirs(WORK, exist_ok=True)


def data():
    random = np.random.default_rng(4)
    tenant = np.where(np.arange(ROWS) < 50_000, 1, np.where(np.arange(ROWS) < 52_000, 2, 3 + np.arange(ROWS) % 96))
    if DATA == "random":
        rows, asked = random.standard_normal((ROWS, SIZE)), random.standard_normal((ASKED, SIZE))
    else:
        # Texts have subjects: 200 centers, and noise around each one.
        centers = random.standard_normal((200, SIZE))
        rows = centers[random.integers(0, 200, ROWS)] + 1.0 * random.standard_normal((ROWS, SIZE))
        asked = centers[random.integers(0, 200, ASKED)] + 1.0 * random.standard_normal((ASKED, SIZE))
    order = random.permutation(ROWS)
    rows, tenant = rows[order].astype(np.float32), tenant[order]
    unit = lambda x: (x / np.linalg.norm(x, axis=1, keepdims=True)).astype(np.float32)
    return unit(rows), tenant.astype(int), unit(asked)


rows, tenants, asked = data()
truth = {}
for t in (1, 2):
    ids = np.flatnonzero(tenants == t)
    truth[t] = [set(ids[np.argsort(-(rows[ids] @ q))[:LIMIT]].tolist()) for q in asked]


def measure(label, near):
    for t in (1, 2):
        near(t, asked[0])
        hits, found, times = 0, 0, []
        for q, good in zip(asked, truth[t]):
            start = time.perf_counter()
            ids = near(t, q)
            times.append((time.perf_counter() - start) * 1000)
            hits, found = hits + len(good & set(ids)), found + len(ids)
        who = "large" if t == 1 else "small"
        print(f"{STORE} | {DATA} | {label} | {who} | {100 * hits / (LIMIT * ASKED):.0f}% | {found / ASKED:.1f} rows | {statistics.median(times):.1f} ms", flush=True)


def folder(path):
    return int(subprocess.run(["du", "-sm", path], capture_output=True, text=True).stdout.split()[0])


def container(name):
    text = subprocess.run(["docker", "stats", "--no-stream", "--format", "{{.MemUsage}}", name], capture_output=True, text=True).stdout
    return text.split("/")[0].strip()


def loaded(start, extra=""):
    print(f"{STORE} | {DATA} | load {time.perf_counter() - start:.0f} s {extra}", flush=True)


def sqlite():
    path = f"{WORK}/plain.db"
    for end in ("", "-wal", "-shm"):
        if os.path.exists(path + end):
            os.unlink(path + end)
    db = sqlite3.connect(path)
    db.execute("pragma journal_mode = wal")
    db.execute("create table p (id integer primary key, tenant integer not null, embedding blob not null) strict")
    start = time.perf_counter()
    db.executemany("insert into p values (?, ?, ?)", ((i, int(t), rows[i].tobytes()) for i, t in enumerate(tenants)))
    db.execute("create index p_tenant on p (tenant)")
    db.commit()
    db.execute("pragma wal_checkpoint(truncate)")
    loaded(start, f"disk {folder(path)} MB")

    def near(t, q):
        ids, blobs = zip(*db.execute("select id, embedding from p where tenant = ?", (t,)))
        score = np.frombuffer(b"".join(blobs), np.float32).reshape(-1, SIZE) @ q
        best = np.argpartition(-score, LIMIT)[:LIMIT]
        return [ids[i] for i in best]

    measure("exact, one customer read from the file", near)


def pgvector():
    import psycopg

    db = psycopg.connect(os.environ["PG_URL"], autocommit=True)
    print("pgvector", db.execute("select version()").fetchone()[0][:16])
    db.execute("create extension if not exists vector")
    print("pgvector", db.execute("select extversion from pg_extension where extname = 'vector'").fetchone()[0])
    db.execute("drop table if exists p")
    db.execute("create table p (id bigint primary key, tenant bigint not null, embedding halfvec(384) not null)")
    start = time.perf_counter()
    text = lambda v: "[" + ",".join(f"{x:.6f}" for x in v) + "]"
    with db.cursor().copy("copy p from stdin") as copy:
        for i, t in enumerate(tenants):
            copy.write_row((i, int(t), text(rows[i])))
    db.execute("create index p_tenant on p (tenant)")
    db.execute("vacuum analyze p")
    loaded(start)
    db.execute("set plan_cache_mode = force_custom_plan")
    near = lambda t, q: [r[0] for r in db.execute(f"select id from p where tenant = {t} order by embedding <=> %s::halfvec limit {LIMIT}", (text(q),))]
    measure("exact", near)
    start = time.perf_counter()
    db.execute("set maintenance_work_mem = '800MB'")
    # A parallel build needs that memory in /dev/shm, and a container has 64 MB there.
    db.execute("set max_parallel_maintenance_workers = 0")
    db.execute("create index p_large on p using hnsw (embedding halfvec_cosine_ops) where tenant = 1")
    size = db.execute("select pg_total_relation_size('p') / 1048576").fetchone()[0]
    loaded(start, f"(index for the large customer) disk {size} MB, memory {container(os.environ['PG_NAME'])}")
    for ef in (40, 200):
        db.execute(f"set hnsw.ef_search = {ef}")
        measure(f"index for the large customer, ef {ef}", near)


def qdrant():
    import requests

    url, http = os.environ["QDRANT_URL"] + "/collections/compare_" + DATA, requests.Session()

    def call(method, path, body):
        answer = http.request(method, url + path, json=body, timeout=120)
        answer.raise_for_status()
        return answer.json()["result"]

    call("PUT", "", {"vectors": {"size": SIZE, "distance": "Cosine"}, "hnsw_config": {"m": 0, "payload_m": 16}})
    call("PUT", "/index?wait=true", {"field_name": "tenant", "field_schema": {"type": "keyword", "is_tenant": True}})
    start = time.perf_counter()
    for i in range(0, ROWS, 1000):
        call("PUT", "/points?wait=true", {"points": [{"id": j, "vector": rows[j].tolist(), "payload": {"tenant": str(tenants[j])}} for j in range(i, i + 1000)]})
    while call("GET", "", None)["status"] != "green":
        time.sleep(1)
    loaded(start, f"memory {container(os.environ['QDRANT_NAME'])}")

    def near(t, q, ef=None):
        body = {"query": q.tolist(), "filter": {"must": [{"key": "tenant", "match": {"value": str(t)}}]}, "limit": LIMIT}
        if ef:
            body["params"] = {"hnsw_ef": ef}
        return [p["id"] for p in call("POST", "/points/query", body)["points"]]

    measure("one index for each customer", near)
    measure("one index for each customer, ef 256", lambda t, q: near(t, q, 256))


def lance():
    import lancedb
    import pyarrow as pa

    path = f"{WORK}/lance-{DATA}"
    if os.path.exists(path):
        shutil.rmtree(path)
    db = lancedb.connect(path)
    start = time.perf_counter()
    vectors = pa.FixedSizeListArray.from_arrays(pa.array(rows.reshape(-1)), SIZE)
    table = db.create_table("p", pa.table({"id": pa.array(range(ROWS)), "tenant": pa.array(tenants), "vector": vectors}))
    table.create_scalar_index("tenant")
    loaded(start, f"disk {folder(path)} MB")
    search = lambda t, q: table.search(q).distance_type("cosine").where(f"tenant = {t}", prefilter=True).select(["id"]).limit(LIMIT)
    ids = lambda s: s.to_arrow()["id"].to_pylist()
    measure("exact", lambda t, q: ids(search(t, q)))
    start = time.perf_counter()
    table.create_index(metric="cosine", vector_column_name="vector", index_type="IVF_PQ")
    loaded(start, f"(IVF_PQ index, all customers) disk {folder(path)} MB")
    measure("IVF_PQ for all, default", lambda t, q: ids(search(t, q)))
    measure("IVF_PQ for all, 50 probes, refine 10", lambda t, q: ids(search(t, q).nprobes(50).refine_factor(10)))
    measure("exact, index skipped", lambda t, q: ids(search(t, q).bypass_vector_index()))
    # The other index keeps every number, so it needs more disk and loses less.
    start = time.perf_counter()
    table.create_index(metric="cosine", vector_column_name="vector", index_type="IVF_FLAT", replace=True)
    table.optimize(cleanup_older_than=timedelta(0))
    loaded(start, f"(IVF_FLAT index, all customers) disk {folder(path)} MB")
    measure("IVF_FLAT for all, default", lambda t, q: ids(search(t, q)))
    measure("IVF_FLAT for all, 50 probes", lambda t, q: ids(search(t, q).nprobes(50)))


def milvus():
    import requests

    url, http = os.environ["MILVUS_URL"] + "/v2/vectordb", requests.Session()
    name = "compare_" + DATA

    def call(path, body):
        answer = http.post(url + path, json=body, timeout=120)
        answer.raise_for_status()
        answer = answer.json()
        if answer["code"] != 0:
            raise SystemExit(f"{path}: {answer}")
        return answer.get("data")

    print("milvus idle memory", container(os.environ["MILVUS_NAME"]))
    call("/collections/create", {
        "collectionName": name,
        "schema": {"autoId": False, "enableDynamicField": False, "fields": [
            {"fieldName": "id", "dataType": "Int64", "isPrimary": True},
            {"fieldName": "tenant", "dataType": "Int64", "isPartitionKey": True},
            {"fieldName": "vector", "dataType": "FloatVector", "elementTypeParams": {"dim": str(SIZE)}},
        ]},
        "indexParams": [{"fieldName": "vector", "indexName": "vector", "metricType": "COSINE", "params": {"index_type": "HNSW", "M": 16, "efConstruction": 200}}],
        "params": {"partitionsNum": 16},
    })
    start = time.perf_counter()
    for i in range(0, ROWS, 1000):
        call("/entities/insert", {"collectionName": name, "data": [{"id": j, "tenant": int(tenants[j]), "vector": rows[j].tolist()} for j in range(i, i + 1000)]})
    call("/collections/flush", {"collectionName": name})
    call("/collections/load", {"collectionName": name})
    while call("/collections/get_load_state", {"collectionName": name})["loadState"] != "LoadStateLoaded":
        time.sleep(1)
    # "indexState" says "Finished" long before the last row is in the index.
    pending = lambda: call("/indexes/describe", {"collectionName": name, "indexName": "vector"})[0]["pendingRows"]
    loaded(start, f"{pending()} rows without their index")

    def near(t, q, ef=None):
        body = {"collectionName": name, "data": [q.tolist()], "annsField": "vector", "filter": f"tenant == {t}", "limit": LIMIT, "outputFields": ["id"], "consistencyLevel": "Bounded"}
        if ef:
            body["searchParams"] = {"params": {"ef": ef}}
        return [int(p["id"]) for p in call("/entities/search", body)]

    measure("just after the load", near)
    while pending() > 0 and time.perf_counter() - start < 420:
        time.sleep(2)
    time.sleep(5)
    loaded(start, f"{pending()} rows without their index, memory {container(os.environ['MILVUS_NAME'])}")
    measure("HNSW, partition key", near)
    measure("HNSW, partition key, ef 256", lambda t, q: near(t, q, 256))


{"sqlite": sqlite, "pgvector": pgvector, "qdrant": qdrant, "lancedb": lance, "milvus": milvus}[STORE]()
print(f"{STORE} | {DATA} | peak memory of this process, with the data of the test: {resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024} MB")
