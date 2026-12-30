# C1: CI lúc xanh lúc đỏ trên cùng commit

- **Nguyên nhân:** Bước build tải tài nguyên từ mạng (font, file…); gặp lỗi mạng thì công cụ **không báo lỗi** mà lặng lẽ dùng phương án khác
- **Cách sửa:** Commit sẵn tài nguyên vào repo để build không gọi mạng
- **Phòng tránh:** [Tự động] Test kiểm tra bản build không gọi tới host ngoài
