# R13: Đổi `NEXT_PUBLIC_SITE_URL` ở nơi deploy mà canonical, link chia sẻ vẫn tên miền cũ

- **Nguyên nhân:** Biến `NEXT_PUBLIC_*` được nhúng vào code lúc build
- **Cách sửa:** Build lại sau khi đổi biến
- **Phòng tránh:** [Ghi nhớ] Mỗi môi trường build với giá trị riêng
