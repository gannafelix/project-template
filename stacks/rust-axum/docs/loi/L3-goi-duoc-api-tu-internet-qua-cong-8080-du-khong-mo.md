# L3: Gọi được API từ Internet qua cổng 8080 dù không mở firewall

- **Nguyên nhân:** Docker map `8080:8080` nghe mọi giao diện và tự thêm luật iptables, vượt qua `ufw`
- **Cách sửa:** Map `127.0.0.1:8080:8080`
- **Phòng tránh:** [Tự động] `docker-compose.yml` mẫu đã map `127.0.0.1`
