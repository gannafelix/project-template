# W4: `pnpm <script> -- --flag …` làm `parseArgs` báo lỗi

- **Nguyên nhân:** pnpm truyền nguyên dấu `--` vào script
- **Cách sửa:** Lọc bỏ `"--"` trước khi gọi `parseArgs`
- **Phòng tránh:** [Ghi nhớ] Script mới nhận tham số thì lọc `--`
