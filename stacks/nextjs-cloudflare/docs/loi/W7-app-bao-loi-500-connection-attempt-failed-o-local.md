# W7: App báo lỗi 500 `connection attempt failed` ở local

- **Nguyên nhân:** Docker Desktop bị tắt, container Postgres dừng
- **Cách sửa:** Mở Docker, chạy `pnpm db:up`
- **Phòng tránh:** [Ghi nhớ] Lỗi kết nối DB ở local thì kiểm `docker ps` trước
