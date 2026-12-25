use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use tower::ServiceExt;

#[tokio::test]
async fn health_returns_ok() {
    let request = Request::get("/health").body(Body::empty()).unwrap();
    let response = compliant_rust_api::app().oneshot(request).await.unwrap();
    assert_eq!(response.status(), StatusCode::OK);
}
