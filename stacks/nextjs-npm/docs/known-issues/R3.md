# R3: (Phòng ngừa) import hằng số từ file `"use client"` vào Server Component

- **Nguyên nhân:** Giá trị export từ module client chỉ là tham chiếu ở server
- **Cách sửa:** Đặt hằng số dùng chung ở `lib/` hoặc `content/`
- **Phòng tránh:** [Ghi nhớ] File `"use client"` chỉ export component
