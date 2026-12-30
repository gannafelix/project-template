# R19: CI lúc xanh lúc đỏ trên cùng commit: test CSP báo chặn stylesheet `fonts.googleapis.com`, dù code không có `<link>` nào tới Google

- **Nguyên nhân:** `next/font/google` của vinext tải font lúc build và cache ở `.vinext/fonts/`. Gặp **lỗi mạng** (không phải lỗi HTTP) thì **không báo lỗi** mà lặng lẽ chèn `<link>` tới Google CDN. CI không có cache nên lần nào cũng tải
- **Cách sửa:** Commit `.vinext/fonts/` của mỗi app (`.gitignore` có `!.vinext/fonts/`). Đổi độ đậm hay subset thì build ở máy một lần, commit cache mới, xóa cache cũ
- **Phòng tránh:** [Tự động] Test e2e "font và CSS chỉ tải từ chính trang" và test CSP đỏ ngay nếu bản build còn gọi Google
