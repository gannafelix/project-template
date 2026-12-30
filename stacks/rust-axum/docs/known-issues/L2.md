# L2: Server không khởi động trên VPS mới: `unable to open database file`

- **Nguyên nhân:** Thư mục chứa file DB (ví dụ `data/`) chưa tồn tại; SQLite chỉ tạo file, không tạo thư mục. Hoặc user chạy dịch vụ không có quyền ghi
- **Cách sửa:** `db::connect` tạo thư mục trước khi mở pool; kiểm chủ sở hữu thư mục (`chown`) và `ReadWritePaths` của systemd
- **Phòng tránh:** [Tự động] `db.rs` mẫu đã tạo thư mục. [Ghi nhớ] Đổi đường dẫn DB thì đổi cả `ReadWritePaths` và volume
