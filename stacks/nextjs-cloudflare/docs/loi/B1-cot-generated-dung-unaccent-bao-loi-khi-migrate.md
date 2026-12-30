# B1: Cột generated dùng `unaccent()` báo lỗi khi migrate

- **Nguyên nhân:** `unaccent` không phải hàm IMMUTABLE
- **Cách sửa:** Bọc trong hàm `f_unaccent` IMMUTABLE ở migration đầu tiên
- **Phòng tránh:** [Tự động] Có trong migration khởi tạo
