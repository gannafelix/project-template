# R16: (Phòng ngừa) Tính năng hỏng trên máy cũ khi dùng API web mới (ví dụ `URLSearchParams.size` trả `undefined`)

- **Nguyên nhân:** API chỉ có từ bản trình duyệt mới
- **Cách sửa:** Dùng cách tương thích (`searchParams.toString() !== ""`)
- **Phòng tránh:** [Ghi nhớ] API web mới phải tra caniuse trước khi dùng ở trang công khai
