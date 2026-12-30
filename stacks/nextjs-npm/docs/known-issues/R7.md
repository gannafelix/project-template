# R7: Cảnh báo hydration mismatch; chữ "Đang mở cửa", ngày hôm nay nhấp nháy đổi sau khi tải

- **Nguyên nhân:** HTML prerender lúc build (hoặc ở server khác múi giờ) đọc giờ khác với lần render đầu ở trình duyệt
- **Cách sửa:** Đọc giờ qua `useSyncExternalStore` hoặc sau khi mount; server render trạng thái trung tính
- **Phòng tránh:** [Ghi nhớ] Giao diện phụ thuộc giờ, `window`, `matchMedia` không đọc lúc render ở server
