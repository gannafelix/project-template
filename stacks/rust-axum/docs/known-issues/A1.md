# A1: Server chạy, request vẫn được trả lời nhưng log không có dòng nào cho request

- **Nguyên nhân:** `TraceLayer::new_for_http()` mặc định tạo span và log phản hồi ở mức **DEBUG**; `RUST_LOG=…,tower_http=info` lọc mất
- **Cách sửa:** `make_span_with(middleware::request_span)` (span INFO) và `on_response(DefaultOnResponse::new().level(Level::INFO))`
- **Phòng tránh:** [Tự động] `lib.rs` đã đặt. [Ghi nhớ] Đổi layer log thì chạy `cargo run` rồi gọi `/health`, nhìn thấy dòng `finished processing request`
