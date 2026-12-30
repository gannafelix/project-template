# W3: Postgres Docker không bật hoặc app nối nhầm DB

- **Nguyên nhân:** Máy đã có PostgreSQL cài sẵn ở cổng 5432
- **Cách sửa:** Docker dùng cổng khác (ví dụ 54329)
- **Phòng tránh:** [Tự động] Đặt cổng riêng trong `docker-compose.yml` và `.env.example`
