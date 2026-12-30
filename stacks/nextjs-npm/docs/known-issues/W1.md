# W1: Sửa code nhưng trang không tự cập nhật (hot reload không chạy); console trình duyệt báo request tới tài nguyên dev bị chặn

- **Nguyên nhân:** Mở dev server bằng `http://127.0.0.1:3000`. Next chặn request từ origin khác tới tài nguyên chỉ có ở dev (HMR); mặc định chỉ cho `localhost` và hostname lúc khởi động
- **Cách sửa:** Mở bằng `http://localhost:3000`. Thật sự cần host khác (tunnel, máy khác trong mạng) thì thêm hostname vào `allowedDevOrigins` trong `next.config.ts`
- **Phòng tránh:** [Ghi nhớ] README và `stack.json` ghi URL `localhost`. Không mở `allowedDevOrigins` rộng hơn cần
