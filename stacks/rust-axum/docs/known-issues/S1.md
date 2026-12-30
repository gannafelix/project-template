# S1: Test với `sqlite::memory:` báo `no such table` lúc có lúc không

- **Nguyên nhân:** Mỗi kết nối trong pool mở một DB trong bộ nhớ **riêng**, chỉ kết nối chạy migration mới có bảng
- **Cách sửa:** Mỗi test một file DB tạm (đường dẫn có id tiến trình và số thứ tự), đã migrate
- **Phòng tránh:** [Tự động] Helper `test_app()` trong `tests/` mẫu
