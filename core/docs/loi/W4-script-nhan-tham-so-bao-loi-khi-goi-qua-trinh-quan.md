# W4: Script nhận tham số báo lỗi khi gọi qua trình quản lý gói (`<pm> <script> -- --flag …`)

- **Nguyên nhân:** Trình quản lý gói truyền nguyên dấu `--` vào script
- **Cách sửa:** Lọc bỏ `"--"` trước khi phân tích tham số
- **Phòng tránh:** [Ghi nhớ] Script mới nhận tham số thì lọc `--` như vậy
