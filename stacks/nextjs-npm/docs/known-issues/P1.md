# P1: Test bấm nút `onClick` mà không có gì xảy ra; lúc qua lúc hỏng

- **Nguyên nhân:** Nút `onClick` chỉ chạy sau khi React hydrate; Playwright bấm vào HTML tĩnh
- **Cách sửa:** Mở trang bằng helper `openHydrated` (`goto` rồi chờ dấu hiệu đã hydrate, xem P5)
- **Phòng tránh:** [Ghi nhớ] Test bấm nút `onClick` (không phải form gửi thẳng) thì dùng `openHydrated`
