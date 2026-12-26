---
title: "Template: Vector Search in Rust with Qdrant"
version: "4.5.1"
updated: "2026-12-26"
tier: 2
---

# Vector Search in Rust with Qdrant Template

Adds search by meaning to a [Rust API](rust-api.md) with Qdrant, a database for vectors. Start with
[pgvector](rust-vector-search.md), and come here only after a measurement:
[Vector Search](../stack/vector-search.md) has the rule. CI runs the tests on this page against a real
Qdrant.

1. Add the crates:

   ```sh
   cargo add reqwest@0.13.5 --features json
   cargo add serde_json@1.0.157
   ```

   The page calls the HTTP interface of Qdrant. The official crate, `qdrant-client` 1.21, always brings
   `ring`, which the `deny.toml` of the template rejects.

2. Create the files below, and make the [changes](#changes) to the files of the API.
3. Give `search` to the handlers that need it, in the state of the router.
4. Set `DIMENSIONS` to the size that your embedding model returns.

For local work, start the server and set `QDRANT_URL=http://127.0.0.1:6333`:

```sh
docker run --rm --publish 127.0.0.1:6333:6333 qdrant/qdrant:v1.21.0
```

## Rules for Qdrant

- **Set an API key and use HTTPS.** Qdrant [accepts every request](https://qdrant.tech/documentation/guides/security/)
  until you set `QDRANT__SERVICE__API_KEY`. Never publish its port to the internet without both.
- **Keep the data in the main database.** Qdrant has only the identifier, the tenant, and the vector. After a
  search, read the passages from the main database, and check there that the user may see them.
- **Save and delete in a [background job](../stack/messaging.md).** There is no transaction across two
  databases. A job that can run twice brings them together again.
- **Know how to build the collection again** from the main database. You need it for a new embedding model,
  and it is also the simplest backup.

## Code

### `src/search.rs`

```rust
//! Finds the passages whose meaning is closest to a question, in Qdrant.

use std::time::Duration;

use anyhow::{Context, bail, ensure};
use reqwest::{
    Client, Method, StatusCode,
    header::{HeaderMap, HeaderValue},
    redirect::Policy,
};
use serde::Deserialize;
use serde_json::{Value, json};

/// The size that the embedding model returns. Another model needs another collection.
pub const DIMENSIONS: usize = 1536;

pub struct Search {
    client: Client,
    collection: String,
}

#[derive(Debug, Deserialize, PartialEq)]
pub struct Match {
    /// The identifier of the passage in the main database.
    pub id: u64,
    /// 1 for the same direction, and -1 for the opposite one.
    pub score: f64,
}

impl Search {
    pub fn new(url: &str, api_key: Option<&str>, collection: &str) -> anyhow::Result<Self> {
        let mut headers = HeaderMap::new();
        if let Some(key) = api_key {
            let mut key = HeaderValue::from_str(key).context("read QDRANT_API_KEY")?;
            key.set_sensitive(true);
            headers.insert("api-key", key);
        }
        let client = Client::builder()
            .default_headers(headers)
            .timeout(Duration::from_secs(10))
            // A redirect would send the key to another server.
            .redirect(Policy::none())
            .build()?;
        Ok(Self {
            client,
            collection: format!("{url}/collections/{collection}"),
        })
    }

    /// Creates the collection when it is missing. Call it at startup.
    pub async fn setup(&self) -> anyhow::Result<()> {
        // One small index for each tenant, instead of one for everybody.
        let collection = json!({
            "vectors": { "size": DIMENSIONS, "distance": "Cosine" },
            "hnsw_config": { "m": 0, "payload_m": 16 },
        });
        self.send(Method::PUT, "", &collection, Some(StatusCode::CONFLICT))
            .await
            .context("create collection")?;
        let index = json!({
            "field_name": "tenant",
            "field_schema": { "type": "keyword", "is_tenant": true },
        });
        self.send(Method::PUT, "/index?wait=true", &index, None)
            .await
            .context("create tenant index")?;
        Ok(())
    }

    /// Saves one passage. Repeating it replaces the vector.
    pub async fn save(&self, tenant: &str, id: u64, embedding: &[f32]) -> anyhow::Result<()> {
        check(embedding)?;
        let points = json!({
            "points": [{ "id": id, "vector": embedding, "payload": { "tenant": tenant } }],
        });
        self.send(Method::PUT, "/points?wait=true", &points, None)
            .await
            .context("save passage")?;
        Ok(())
    }

    pub async fn delete(&self, id: u64) -> anyhow::Result<()> {
        let points = json!({ "points": [id] });
        self.send(Method::POST, "/points/delete?wait=true", &points, None)
            .await
            .context("delete passage")?;
        Ok(())
    }

    /// The closest passages of one tenant, the closest first.
    pub async fn nearest(
        &self,
        tenant: &str,
        question: &[f32],
        limit: usize,
    ) -> anyhow::Result<Vec<Match>> {
        check(question)?;
        let query = json!({
            "query": question,
            "filter": { "must": [{ "key": "tenant", "match": { "value": tenant } }] },
            "limit": limit,
        });
        let mut answer = self
            .send(Method::POST, "/points/query", &query, None)
            .await
            .context("search passages")?;
        serde_json::from_value(answer["result"]["points"].take()).context("read matches")
    }

    async fn send(
        &self,
        method: Method,
        path: &str,
        body: &Value,
        accepted: Option<StatusCode>,
    ) -> anyhow::Result<Value> {
        let url = format!("{}{path}", self.collection);
        let response = self.client.request(method, url).json(body).send().await?;
        let status = response.status();
        if !status.is_success() && Some(status) != accepted {
            // Not always JSON: a wrong key and a proxy answer with text.
            let text = response.text().await?;
            bail!("Qdrant answered {status}: {text}");
        }
        Ok(response.json().await?)
    }
}

fn check(embedding: &[f32]) -> anyhow::Result<()> {
    ensure!(
        embedding.len() == DIMENSIONS,
        "expected {DIMENSIONS} dimensions, and got {}",
        embedding.len()
    );
    // Qdrant accepts it, and then every passage is equally close.
    ensure!(embedding.iter().any(|value| *value != 0.0), "empty vector");
    Ok(())
}
```

## Changes

Add the lines with `+`. CI applies these blocks too.

### Change `src/lib.rs`

```diff
+pub mod search;

 use std::time::Duration;
```

### Change `src/config.rs`

```diff
     pub port: u16,
+    pub qdrant_url: String,
+    /// May be missing only for a server on your own computer.
+    pub qdrant_api_key: Option<String>,
@@
             port: port.parse().context("PORT must be a port number")?,
+            qdrant_url: env::var("QDRANT_URL").context("QDRANT_URL is missing")?,
+            qdrant_api_key: env::var("QDRANT_API_KEY").ok(),
```

### Change `src/main.rs`

```diff
     let config = Config::from_env()?;
+    let api_key = config.qdrant_api_key.as_deref();
+    let search = api::search::Search::new(&config.qdrant_url, api_key, "passages")?;
+    search.setup().await?;
```

## Tests

### `tests/search.rs`

```rust
use std::{
    env,
    sync::{
        Arc,
        atomic::{AtomicUsize, Ordering},
    },
};

use api::search::{DIMENSIONS, Match, Search};
use axum::{Router, http::StatusCode, response::Redirect};
use tokio::net::TcpListener;

/// A vector that points mostly to one axis, so the scores are known.
fn embedding(axis: usize, noise: f32) -> Vec<f32> {
    let mut vector = vec![0.0; DIMENSIONS];
    vector[axis] = 1.0;
    vector[axis + 1] = noise;
    vector
}

/// Each test has its own collection. A second run starts from an empty one.
async fn open(name: &str) -> Search {
    let url = env::var("QDRANT_URL").expect("set QDRANT_URL, such as http://127.0.0.1:6333");
    let collection = format!("{url}/collections/test-{name}");
    reqwest::Client::new()
        .delete(collection)
        .send()
        .await
        .unwrap();
    let search = Search::new(&url, None, &format!("test-{name}")).unwrap();
    search.setup().await.unwrap();
    search
}

fn ids(matches: &[Match]) -> Vec<u64> {
    matches.iter().map(|found| found.id).collect()
}

#[tokio::test]
async fn returns_the_closest_passages_of_the_tenant_first() {
    let search = open("closest").await;
    search.save("a", 1, &embedding(10, 0.0)).await.unwrap();
    search.save("a", 2, &embedding(0, 0.5)).await.unwrap();
    search.save("a", 3, &embedding(0, 0.0)).await.unwrap();
    search.save("b", 4, &embedding(0, 0.0)).await.unwrap();

    let question = embedding(0, 0.0);
    let found = search.nearest("a", &question, 10).await.unwrap();
    assert_eq!(ids(&found), [3, 2, 1]);
    assert!((found[0].score - 1.0).abs() < 0.001);
    assert_eq!(ids(&search.nearest("a", &question, 1).await.unwrap()), [3]);
    assert_eq!(ids(&search.nearest("b", &question, 10).await.unwrap()), [4]);
}

#[tokio::test]
async fn saving_deleting_and_starting_can_be_repeated() {
    let search = open("repeated").await;
    search.save("a", 1, &embedding(10, 0.0)).await.unwrap();
    search.save("a", 1, &embedding(0, 0.0)).await.unwrap();
    search.setup().await.unwrap();
    let found = search.nearest("a", &embedding(0, 0.0), 10).await.unwrap();
    assert_eq!(ids(&found), [1]);
    assert!((found[0].score - 1.0).abs() < 0.001);

    search.delete(1).await.unwrap();
    search.delete(1).await.unwrap();
    let found = search.nearest("a", &embedding(0, 0.0), 10).await.unwrap();
    assert!(found.is_empty());
}

#[tokio::test]
async fn rejects_vectors_that_cannot_be_compared() {
    let search = open("rejected").await;
    assert!(search.save("a", 1, &[1.0, 2.0]).await.is_err());
    assert!(search.save("a", 1, &vec![0.0; DIMENSIONS]).await.is_err());
    assert!(search.nearest("a", &[1.0], 10).await.is_err());
}

/// Starts a server that takes the place of Qdrant, and returns its address.
async fn serve(router: Router) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, router).await });
    format!("http://{address}")
}

#[tokio::test]
async fn never_sends_the_key_to_another_server() {
    let requests = Arc::new(AtomicUsize::new(0));
    let counter = requests.clone();
    let other = Router::new().fallback(async move || {
        counter.fetch_add(1, Ordering::Relaxed);
        "{}"
    });
    let other = serve(other).await;
    let server = Router::new().fallback(async move || Redirect::temporary(&other));

    let search = Search::new(&serve(server).await, Some("key"), "test").unwrap();
    let error = search.setup().await.unwrap_err();
    assert!(format!("{error:#}").contains("307"), "{error:#}");
    assert_eq!(requests.load(Ordering::Relaxed), 0);
}

#[tokio::test]
async fn shows_an_answer_that_is_not_json() {
    let server = Router::new().fallback((StatusCode::UNAUTHORIZED, "wrong key"));
    let search = Search::new(&serve(server).await, Some("key"), "test").unwrap();
    let error = format!("{:#}", search.setup().await.unwrap_err());
    assert!(
        error.contains("401") && error.contains("wrong key"),
        "{error}"
    );
}
```
