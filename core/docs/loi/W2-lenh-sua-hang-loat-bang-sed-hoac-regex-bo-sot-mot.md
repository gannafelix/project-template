# W2: Lệnh sửa hàng loạt bằng `sed` hoặc regex bỏ sót một số chỗ

- **Nguyên nhân:** Formatter đã xuống dòng code, nên mẫu tìm kiếm không còn khớp
- **Cách sửa:** Dùng mẫu có ranh giới từ (`\b`), rồi chạy kiểm tra kiểu
- **Phòng tránh:** [Tự động] Luôn chạy `commands.check` sau khi sửa hàng loạt. Kiểm tra kiểu bắt được tên còn sót
