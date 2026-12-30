//! {{PROJECT_NAME}}: Axum + SQLite backend.

pub mod config;
pub mod db;
pub mod error;
mod middleware;
mod routes;

use axum::{
    Router,
    http::{HeaderValue, Method, StatusCode, header},
};
use sqlx::SqlitePool;
use tower_http::{
    catch_panic::CatchPanicLayer,
    compression::CompressionLayer,
    cors::{AllowOrigin, CorsLayer},
    limit::RequestBodyLimitLayer,
    request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer},
    set_header::SetResponseHeaderLayer,
    timeout::TimeoutLayer,
    trace::{DefaultOnResponse, TraceLayer},
};
use tracing::Level;

use crate::{config::Config, middleware::REQUEST_ID};

/// Shared by every handler. Cheap to clone (the pool is reference-counted).
#[derive(Clone)]
pub struct AppState {
    pub db: SqlitePool,
}

/// The full application: routes plus the middleware stack.
pub fn app(state: AppState, config: &Config) -> Router {
    with_middleware(routes::router().with_state(state), config)
}

/// Middleware stack (outermost layer listed last). Separate from `app()` so tests can attach fake routes (for example
/// one that panics).
fn with_middleware(router: Router, config: &Config) -> Router {
    let origins: Vec<HeaderValue> = config
        .cors_origins
        .iter()
        .filter_map(|o| o.parse().ok())
        .collect();
    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::list(origins))
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::PATCH,
            Method::DELETE,
        ])
        .allow_headers([header::CONTENT_TYPE, header::AUTHORIZATION]);

    router
        .layer(RequestBodyLimitLayer::new(config.body_limit))
        .layer(TimeoutLayer::with_status_code(
            StatusCode::REQUEST_TIMEOUT,
            config.request_timeout,
        ))
        // A handler panic breaks only that request (500), not the others. This layer's plain-text response is turned
        // into `{"error"}` by `json_errors` outside it; the panic message goes only to the log.
        .layer(CatchPanicLayer::new())
        .layer(axum::middleware::map_response(middleware::json_errors))
        .layer(CompressionLayer::new())
        .layer(cors)
        .layer(SetResponseHeaderLayer::overriding(
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            header::REFERRER_POLICY,
            HeaderValue::from_static("no-referrer"),
        ))
        // The API returns data, not static assets: by default browsers/proxies may not cache it. A route that needs
        // caching sets `Cache-Control` itself; this layer does not override it.
        .layer(SetResponseHeaderLayer::if_not_present(
            header::CACHE_CONTROL,
            HeaderValue::from_static("no-store"),
        ))
        .layer(PropagateRequestIdLayer::new(REQUEST_ID))
        // tower-http defaults to DEBUG level, which `RUST_LOG=tower_http=info` filters out: no request logs at all.
        .layer(
            TraceLayer::new_for_http()
                .make_span_with(middleware::request_span)
                .on_response(DefaultOnResponse::new().level(Level::INFO)),
        )
        .layer(SetRequestIdLayer::new(REQUEST_ID, MakeRequestUuid))
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)] // Tests: a panic is the failure report.

    use super::*;
    use axum::{body::Body, http::Request, routing::get};
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    /// Fake route that panics on purpose to check `CatchPanicLayer`.
    async fn boom() -> &'static str {
        panic!("fake error in handler")
    }

    #[tokio::test]
    async fn handler_panic_is_500_json_and_hides_the_message() {
        let config = Config::from_lookup(|_| None).unwrap();
        let app = with_middleware(Router::new().route("/boom", get(boom)), &config);

        let res = app
            .oneshot(Request::get("/boom").body(Body::empty()).unwrap())
            .await
            .unwrap();

        assert_eq!(res.status(), StatusCode::INTERNAL_SERVER_ERROR);
        let bytes = res.into_body().collect().await.unwrap().to_bytes();
        let body: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(
            body,
            serde_json::json!({ "error": "internal server error" })
        );
    }
}
