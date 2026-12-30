# W10: Formatter (`dotnet format --verify-no-changes`, Prettier `--check`…) báo hàng loạt lỗi xuống dòng (`ENDOFLINE`) ở file vừa sửa bằng script

- **Nguyên nhân:** Script Python trên Windows mở file ở chế độ chữ (`open(p, 'w')`) nên tự đổi `\n` thành `\r\n` (CRLF), trong khi repo dùng LF
- **Cách sửa:** Đổi lại LF (`sed -i 's/\r$//' <file>`) rồi chạy formatter
- **Phòng tránh:** [Ghi nhớ] Script sửa file trên Windows thì mở với `newline=''` (Python) để giữ nguyên LF; tốt nhất dùng Edit/Write. [Tự động] `commands.check` bắt được
