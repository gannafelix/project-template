# R14: Console trình duyệt đầy lỗi 404 khi cuộn trang ở bản build

- **Nguyên nhân:** `<Link>` prefetch các route chưa tồn tại
- **Cách sửa:** Tạo route trước, hoặc chưa đặt link (dùng `<a>` thường tới trang tạm)
- **Phòng tránh:** [Ghi nhớ] Danh sách việc trước khi ra mắt ghi các route còn thiếu
