# S3: Thêm file migration mới nhưng bảng không được tạo

- **Nguyên nhân:** `sqlx::migrate!` nhúng migration lúc biên dịch; cargo không biết thư mục `migrations/` đổi nên không build lại
- **Cách sửa:** Chạm lại một file `.rs` rồi build; lâu dài thêm `build.rs` với `cargo:rerun-if-changed=migrations`
- **Phòng tránh:** [Tự động] `build.rs` đã có (Dockerfile chép cả file này)
