# A1: Công cụ điều khiển trình duyệt của agent lỗi lặp lại (mất tab, mất kết nối) dù đã thử lại

- **Nguyên nhân:** Tiện ích hoặc cài đặt của trình duyệt can thiệp vào tab do agent điều khiển
- **Cách sửa:** **Người dùng:** tạm tắt tiện ích liên quan rồi thử lại. **AI:** thử tối đa 2 lần; lỗi lặp lại thì **dừng dùng trình duyệt** và chuyển sang kiểm tra bằng HTTP hoặc test E2E
- **Phòng tránh:** [Tự động] Có lệnh kiểm tra nhanh bằng HTTP và test E2E chạy trình duyệt riêng, không phụ thuộc trình duyệt của người dùng
