# L4: Container chạy nhưng `curl 127.0.0.1:8080` trên máy chủ không trả lời

- **Nguyên nhân:** Trong container ứng dụng nghe `127.0.0.1` (mặc định) nên cổng map vào không tới được
- **Cách sửa:** Đặt `HOST=0.0.0.0` **trong container**; giới hạn ra ngoài nằm ở phần `ports`
- **Phòng tránh:** [Tự động] `Dockerfile` và `docker-compose.yml` mẫu đã đặt
