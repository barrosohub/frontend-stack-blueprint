use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> std::io::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::from_default_env())
        .init();

    let listener = TcpListener::bind("0.0.0.0:8080").await?;
    tracing::info!(address = %listener.local_addr()?, "listening");
    axum::serve(listener, compliant_rust_api::app())
        .with_graceful_shutdown(async {
            // Without a signal handler the server keeps running, which is the safe default.
            let _ = tokio::signal::ctrl_c().await;
        })
        .await
}
