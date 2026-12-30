//! The application's own middleware (what tower-http does not provide): a log span per request and uniform error
//! responses.

use axum::{
    body::Body,
    http::{HeaderName, HeaderValue, Request, Response, header},
};
use serde_json::json;
use tracing::Span;

pub(crate) const REQUEST_ID: HeaderName = HeaderName::from_static("x-request-id");

/// Span around every log line of a request. Records only the path, not the query string or headers: the query may
/// contain personal data, the headers include `Authorization` (docs/stack/security.md section 5). INFO level so it is
/// still visible with `RUST_LOG=…=info`.
pub(crate) fn request_span(request: &Request<Body>) -> Span {
    let request_id = request
        .headers()
        .get(REQUEST_ID)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("-");
    tracing::info_span!(
        "request",
        method = %request.method(),
        path = request.uri().path(),
        request_id,
    )
}

/// Errors produced outside handlers (missing route, wrong method, 408 timeout, body too large, malformed JSON) are
/// plain text or an empty body by default. Converts them to `{"error": "..."}` so clients handle only one error shape
/// (docs/stack/api-standards.md section 3). Responses that are already JSON (from `AppError`) are left as is.
pub(crate) async fn json_errors(response: Response<Body>) -> Response<Body> {
    let status = response.status();
    if !(status.is_client_error() || status.is_server_error()) || is_json(&response) {
        return response;
    }
    let message = status
        .canonical_reason()
        .map_or_else(|| "error".to_owned(), str::to_lowercase);
    // Keep the original headers (for example `Allow` on a 405, `x-request-id`), replace only the body.
    let (mut parts, _) = response.into_parts();
    parts.headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/json"),
    );
    parts.headers.remove(header::CONTENT_LENGTH);
    Response::from_parts(parts, Body::from(json!({ "error": message }).to_string()))
}

fn is_json(response: &Response<Body>) -> bool {
    response
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| value.starts_with("application/json"))
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)] // Tests: a panic is the failure report.

    use super::*;
    use axum::http::StatusCode;
    use http_body_util::BodyExt;

    async fn body_json(response: Response<Body>) -> serde_json::Value {
        let bytes = response.into_body().collect().await.unwrap().to_bytes();
        serde_json::from_slice(&bytes).unwrap()
    }

    fn plain(status: StatusCode, text: &'static str) -> Response<Body> {
        Response::builder()
            .status(status)
            .header(header::CONTENT_TYPE, "text/plain; charset=utf-8")
            .header(header::ALLOW, "GET")
            .body(Body::from(text))
            .unwrap()
    }

    #[tokio::test]
    async fn plain_text_error_becomes_json_and_keeps_headers() {
        let response = json_errors(plain(StatusCode::METHOD_NOT_ALLOWED, "nope")).await;
        assert_eq!(response.status(), StatusCode::METHOD_NOT_ALLOWED);
        assert_eq!(response.headers()[header::CONTENT_TYPE], "application/json");
        assert_eq!(response.headers()[header::ALLOW], "GET");
        assert_eq!(
            body_json(response).await,
            json!({ "error": "method not allowed" })
        );
    }

    #[tokio::test]
    async fn empty_error_body_becomes_json() {
        let response = Response::builder()
            .status(StatusCode::REQUEST_TIMEOUT)
            .body(Body::empty())
            .unwrap();
        let response = json_errors(response).await;
        assert_eq!(
            body_json(response).await,
            json!({ "error": "request timeout" })
        );
    }

    #[tokio::test]
    async fn json_error_is_left_alone() {
        let response = Response::builder()
            .status(StatusCode::BAD_REQUEST)
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(r#"{"error":"no name"}"#))
            .unwrap();
        let response = json_errors(response).await;
        assert_eq!(body_json(response).await, json!({ "error": "no name" }));
    }

    #[tokio::test]
    async fn success_is_left_alone() {
        let response = json_errors(plain(StatusCode::OK, "ok")).await;
        assert_eq!(
            response.headers()[header::CONTENT_TYPE],
            "text/plain; charset=utf-8"
        );
    }
}
