# R11: Test Playwright bấm nút `onClick` mà không có gì xảy ra; lúc qua lúc hỏng

- **Nguyên nhân:** Nút `onClick` chỉ chạy sau khi React hydrate; dev server nạp script chậm nên Playwright bấm vào HTML tĩnh
- **Cách sửa:** Mở trang bằng helper `openHydrated` (`goto` rồi `waitForLoadState("networkidle")`)
- **Phòng tránh:** [Ghi nhớ] Test bấm nút `onClick` (không phải form gửi thẳng) thì dùng `openHydrated`
