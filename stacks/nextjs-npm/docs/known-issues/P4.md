# P4: Test CSP hoặc "chỉ tải từ chính trang" đỏ vì ảnh, font, script từ miền lạ

- **Nguyên nhân:** Thêm dịch vụ hoặc host ảnh mới mà chưa cập nhật CSP, hoặc nạp tài nguyên bằng `<link>`/`<script>` tới miền khác
- **Cách sửa:** Tự host (`next/font`, `next/image`), hoặc thêm host vào CSP có chủ đích
- **Phòng tránh:** [Tự động] Test e2e vi phạm CSP trên bản build
