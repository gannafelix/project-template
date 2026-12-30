# R12: `next/image` báo hostname chưa được cấu hình, ảnh không hiện

- **Nguyên nhân:** Host ảnh ngoài chưa có trong `images.remotePatterns`
- **Cách sửa:** Thêm đúng `protocol` và `hostname` vào `remotePatterns`, khởi động lại dev server
- **Phòng tránh:** [Ghi nhớ] Không dùng ký tự đại diện rộng; thêm host ảnh thì xem cả CSP
