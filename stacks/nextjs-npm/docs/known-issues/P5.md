# P5: Test chờ `waitForLoadState("networkidle")` hết giờ 30s ở mọi trang

- **Nguyên nhân:** Trang có nhiều `<Link>`: Next prefetch liên tục nên mạng không bao giờ rảnh
- **Cách sửa:** Chờ `"load"`; cần chắc đã hydrate thì chờ một dấu hiệu cụ thể (phần tử chỉ hiện sau hydrate, `data-hydrated` trên `<html>`)
- **Phòng tránh:** [Tự động] Test e2e của khung dùng `"load"`. [Ghi nhớ] Không dùng `networkidle` với Next
