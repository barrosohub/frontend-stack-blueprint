---
title: "Template: MCP Server in Rust"
version: "4.4.1"
updated: "2026-12-26"
tier: 2
---

# MCP Server in Rust Template

A server for the [Model Context Protocol](https://modelcontextprotocol.io) over stdio, with one
tool. An MCP client starts the binary and talks to it through standard input and output.

Copy `.gitignore`, `rust-toolchain.toml`, `clippy.toml`, `deny.toml`, and the CI workflow from the
[Rust API template](rust-api.md), without its Docker job. Run `cargo build` once, and commit the
`Cargo.lock` that it writes: the checks use `--locked`. CI builds this page with that policy, and
its test talks to the real binary.

- **Keep `default-features = false`.** The default features of `rmcp` bring chrono, which
  `deny.toml` rejects.
- **Never print to standard output.** It carries the protocol, and one `println!` breaks the
  client. Logs go to standard error.
- **Treat every argument as untrusted.** A model chooses it, perhaps after it read a hostile page.
  Validate it, and give the server only the access that its tools need.
- **Ask a person before an effect** that cannot be undone. Set `read_only_hint` or
  `destructive_hint` on each tool, but do not rely on them: the client may ignore a hint.

The server accepts the current protocol, `2026-07-28`, and the ones that start with `initialize`.
`rmcp` chooses by the first message, and the tests cover both.

For a server that other machines call, use the `transport-streamable-http-server` feature behind the
login and the limits of the API. This page does not test that transport.

## Code

### `Cargo.toml`

```toml
[package]
name = "clock-mcp"
version = "0.1.0"
edition = "2024"
publish = false

[dependencies]
anyhow = "1.0.105"
jiff = "1.1.1"
rmcp = { version = "3.17.0", default-features = false, features = ["server", "macros", "transport-io"] }
schemars = "1.2.3"
serde = { version = "1.0.230", features = ["derive"] }
tokio = { version = "1.55.0", features = ["macros", "rt-multi-thread"] }
tracing = "0.1.45"
tracing-subscriber = { version = "0.3.24", features = ["env-filter"] }

[dev-dependencies]
serde_json = "1.0.157"

[lints.rust]
unsafe_code = "forbid"

[lints.clippy]
dbg_macro = "warn"
print_stdout = "warn"
todo = "warn"
unwrap_used = "warn"

[profile.release]
lto = "thin"
strip = true
```

### `src/main.rs`

```rust
mod clock;

use anyhow::Context;
use rmcp::{ServiceExt, transport::stdio};
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let filter = EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info"));
    tracing_subscriber::fmt()
        .with_env_filter(filter)
        // Standard output carries the protocol.
        .with_writer(std::io::stderr)
        .with_ansi(false)
        .init();

    let server = clock::Clock
        .serve(stdio())
        .await
        .context("start the MCP server")?;
    // Ends when the client closes standard input.
    server.waiting().await?;
    Ok(())
}
```

### `src/clock.rs`

```rust
//! The tools of the server.

use jiff::Timestamp;
use rmcp::{
    Json, ServerHandler, handler::server::wrapper::Parameters, tool, tool_handler, tool_router,
};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

#[derive(Clone)]
pub struct Clock;

#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct Place {
    /// IANA time zone, such as "America/Fortaleza".
    time_zone: String,
}

#[derive(Serialize, JsonSchema)]
struct LocalTime {
    /// Date and time with the offset, in RFC 3339.
    time: String,
}

#[tool_router]
impl Clock {
    /// Returns the current date and time in a time zone.
    #[tool(annotations(read_only_hint = true, open_world_hint = false))]
    async fn current_time(
        &self,
        Parameters(place): Parameters<Place>,
    ) -> Result<Json<LocalTime>, String> {
        // The model reads this error, so it says how to correct the call.
        let now = Timestamp::now()
            .in_tz(&place.time_zone)
            .map_err(|_| "unknown time zone; use an IANA name".to_owned())?;
        Ok(Json(LocalTime {
            time: now.strftime("%Y-%m-%dT%H:%M:%S%:z").to_string(),
        }))
    }
}

#[tool_handler]
impl ServerHandler for Clock {}
```

## Tests

### `tests/stdio.rs`

```rust
use std::{
    io::{BufRead, BufReader, Write},
    process::{Child, ChildStdin, ChildStdout, Command, Stdio},
};

use serde_json::{Value, json};

struct Client {
    server: Child,
    input: ChildStdin,
    output: BufReader<ChildStdout>,
}

impl Client {
    /// Starts the server, without the first message of the protocol.
    fn spawn() -> Self {
        let mut server = Command::new(env!("CARGO_BIN_EXE_clock-mcp"))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        let input = server.stdin.take().unwrap();
        let output = BufReader::new(server.stdout.take().unwrap());
        Self {
            server,
            input,
            output,
        }
    }

    /// Starts the server as clients did before the protocol of 2026-07-28.
    fn start() -> Self {
        let mut client = Self::spawn();
        let info = json!({
            "protocolVersion": "2025-11-25",
            "capabilities": {},
            "clientInfo": { "name": "test", "version": "0" },
        });
        client.request("initialize", info);
        client.send(&json!({ "jsonrpc": "2.0", "method": "notifications/initialized" }));
        client
    }

    fn send(&mut self, message: &Value) {
        writeln!(self.input, "{message}").unwrap();
    }

    fn request(&mut self, method: &str, params: Value) -> Value {
        self.send(&json!({ "jsonrpc": "2.0", "id": 1, "method": method, "params": params }));
        let mut line = String::new();
        self.output.read_line(&mut line).unwrap();
        // Fails when anything other than the protocol reaches standard output.
        let mut answer: Value = serde_json::from_str(&line).unwrap();
        assert_eq!(answer["id"], 1, "{answer}");
        answer["result"].take()
    }

    fn current_time(&mut self, time_zone: &str) -> Value {
        let arguments = json!({ "time_zone": time_zone });
        let call = json!({ "name": "current_time", "arguments": arguments });
        self.request("tools/call", call)
    }

    fn stop(mut self) {
        drop(self.input);
        assert!(self.server.wait().unwrap().success());
    }
}

#[test]
fn accepts_the_current_protocol() {
    let mut client = Client::spawn();
    let params = json!({ "_meta": {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientInfo": { "name": "test", "version": "0" },
        "io.modelcontextprotocol/clientCapabilities": {},
    } });
    let result = client.request("server/discover", params.clone());
    let versions = result["supportedVersions"].as_array().unwrap();
    assert!(versions.contains(&json!("2026-07-28")), "{result}");
    let result = client.request("tools/list", params);
    assert_eq!(result["tools"][0]["name"], "current_time");
    client.stop();
}

#[test]
fn describes_the_tool() {
    let mut client = Client::start();
    let result = client.request("tools/list", json!({}));
    let tool = &result["tools"][0];
    assert_eq!(tool["name"], "current_time");
    assert_eq!(tool["annotations"]["readOnlyHint"], true);
    assert_eq!(tool["inputSchema"]["required"], json!(["time_zone"]));
    client.stop();
}

#[test]
fn answers_with_the_local_time() {
    let mut client = Client::start();
    let result = client.current_time("America/Fortaleza");
    let time = result["structuredContent"]["time"].as_str().unwrap();
    assert!(time.ends_with("-03:00"), "{time}");
    client.stop();
}

#[test]
fn explains_an_invalid_time_zone() {
    let mut client = Client::start();
    let result = client.current_time("Mars/Olympus");
    assert_eq!(result["isError"], true);
    let message = result["content"][0]["text"].as_str().unwrap();
    assert!(message.contains("IANA"), "{message}");
    client.stop();
}
```
