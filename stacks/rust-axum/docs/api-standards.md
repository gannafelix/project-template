# API standards (stack rust-axum)

> Applies when adding or changing an endpoint. The general principles on permissions and input are in `docs/06-coding-standards.md` and `docs/13-security-standards.md`.

## 1. Routes

- One file per resource group, `src/routes/<group>.rs`, registered in `src/routes/mod.rs`. Do not scatter route declarations.
- Paths are plural nouns, lowercase, hyphenated: `/orders`, `/orders/{id}`, `/leads`. Axum 0.8 uses the `{id}` syntax (no longer `:id`).
- Methods match their semantics: `GET` reads (never writes), `POST` creates, `PATCH` changes part of a resource, `DELETE` deletes. For a business action that does not fit CRUD use `POST /orders/{id}/cancel`.
- `GET /health` returns 200 when both the server and the DB answer. Used for the Docker healthcheck and uptime monitoring; it needs no login and returns no sensitive information.
- If an API contract change would break old clients, add a new route or a new field (expand → contract); do not change it silently.

## 2. Handlers

Fixed order:

```rust
pub async fn cancel_order(
    State(state): State<AppState>,
    user: AuthUser,                    // 1. check permissions (extractor); on failure, stop before anything else
    Path(id): Path<OrderId>,           // 2. typed input (the extractor returns 400 if malformed)
) -> Result<Json<OrderView>, AppError> {
    let order = queries::find_owned(&state.db, id, user.id).await?   // 3. read
        .ok_or(AppError::NotFound)?;
    let change = orders::cancel(order.status)?;                       // 4. decide (pure)
    let mut tx = state.db.begin().await?;                             // 5. write in a transaction
    queries::apply_change(&mut tx, id, order.status, change).await?;
    audit::record(&mut tx, user.id, "order.cancel", id).await?;       // 6. audit
    tx.commit().await?;
    Ok(Json(OrderView::from(change)))
}
```

- Handlers only orchestrate, about 40 lines. Business rules live in the pure module.
- The return type is a separate `Serialize` struct for the response (`OrderView`); do not return the DB row struct directly: this avoids exposing columns added later.

## 3. Errors

Every error returns JSON in the same shape:

```json
{ "error": "order not found" }
```

| `AppError` variant                    | HTTP | Message to the client                                                                       | Log                              |
| ------------------------------------- | ---- | ------------------------------------------------------------------------------------------- | -------------------------------- |
| `BadRequest(msg)`                     | 400  | `msg` (says clearly which field is wrong, reveals no technical details)                     | Not needed                       |
| `Unauthorized`                        | 401  | Generic                                                                                     | Not needed                       |
| `NotFound`                            | 404  | Generic. No permission to view also returns 404, so as not to reveal that the record exists | Not needed                       |
| `Conflict(msg)`                       | 409  | `msg` (for example the status has already changed, duplicate)                               | Not needed                       |
| `Database(_)` and other system errors | 500  | `"internal error"`                                                                          | `tracing::error!` with the cause |

- The skeleton has `BadRequest`, `NotFound` and `Database`. Add `Unauthorized` and `Conflict` with the first endpoint that needs them.
- Adding a new kind of error: add a variant to `AppError` and a line to the `match` in `into_response`, with a test of the status code.
- Errors from Axum extractors (malformed JSON, missing `Content-Type`, wrong path type) are plain text in Axum; the `json_errors` middleware (`src/middleware.rs`) turns them into `{"error"}` with a generic message (for example `"bad request"`). To tell the client which field is wrong, wrap the extractor (for example write your own `ValidJson<T>` that uses `JsonRejection` and converts it to `AppError::BadRequest`).
- A route that does not exist returns 404 (tested).

## 4. Input

- Body, query and path are all deserialized into typed structs (`Json<CreateLead>`, `Query<ListParams>`, `Path<OrderId>`). Do not read a `serde_json::Value` and pick fields by hand.
- `#[serde(deny_unknown_fields)]` on bodies that write data, so a client that sends a wrong field finds out immediately.
- Validate at the edge, before touching the DB: strings have a length limit (a named constant), numbers have a valid range, emails/phone numbers are parsed into checked types. Write a pure `validate(self) -> Result<Checked, AppError>` function with unit tests, or use a validation crate if adding one has been agreed.
- Do not trust "hidden" fields from the client: price, status and owner are always read back from the DB.
- Pagination: `limit` has a maximum (for example `MAX_PAGE_SIZE`); an unexpected value falls back to the default or returns 400, never 500.

## 5. Limits, timeout, CORS

- `RequestBodyLimitLayer` and `TimeoutLayer` apply to **every** route (set in `app()`). For a route that needs a larger body (file upload), set a separate limit for that route; do not raise the general limit.
- A timeout returns 408. If a query may be slow, fix the query or add an index; do not raise the general timeout.
- CORS (`CorsLayer`): `allow_origin` is the list of real domains from `CORS_ORIGINS`, **not** `Any` and not a reflected `Origin`. Allow only the methods and headers actually used.
- CORS is not a security layer for the API: it only constrains browsers. Every endpoint must still check permissions itself.

## 6. API testing

Every new endpoint has tests in `tests/` that call the router directly with `oneshot`:

- [ ] Success case: status code, JSON shape, data written to the DB.
- [ ] Invalid input: 400 with `{"error"}`.
- [ ] Insufficient permissions or not the owner: 401/404.
- [ ] Racing state transitions: the second one returns 409.
- [ ] Required headers (`x-request-id`, CORS for the right domain, no CORS for an unknown domain).
