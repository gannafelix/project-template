# S4: Khóa ngoại không có tác dụng, xóa dòng cha vẫn còn dòng con

- **Nguyên nhân:** SQLite mặc định tắt `foreign_keys`, phải bật trên **mỗi** kết nối
- **Cách sửa:** `SqliteConnectOptions::foreign_keys(true)`
- **Phòng tránh:** [Tự động] `db.rs` mẫu đã bật
