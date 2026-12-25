//! The HTTP application, separate from `main` so that tests can call it.

use axum::{Router, routing::get};

/// Builds the router.
///
/// ```
/// let app = compliant_rust_api::app();
/// assert!(app.has_routes());
/// ```
pub fn app() -> Router {
    Router::new().route("/health", get(health))
}

async fn health() -> &'static str {
    "ok"
}
