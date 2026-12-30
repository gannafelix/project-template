# W3: Dịch vụ chạy ở máy (DB trong Docker…) trùng cổng với bản đã cài sẵn trên máy

- **Nguyên nhân:** Hai tiến trình cùng dùng cổng mặc định
- **Cách sửa:** Đổi cổng của bản trong Docker sang cổng ít gặp
- **Phòng tránh:** [Tự động] Đặt cổng riêng trong file cấu hình Docker và file `.env` mẫu
