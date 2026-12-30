# R4: Class Tailwind dùng token (ví dụ `text-brand`) không có tác dụng

- **Nguyên nhân:** Biến CSS có trong `styles/tokens.css` nhưng chưa khai báo trong theme của Tailwind
- **Cách sửa:** Thêm token vào cấu hình theme của Tailwind (trỏ tới biến CSS)
- **Phòng tránh:** [Ghi nhớ] axe bắt lỗi tương phản khi chữ mất màu
