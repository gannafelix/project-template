# D2: Nâng một gói xong thì xuất hiện hai bản của cùng một thư viện, lỗi kiểu khó hiểu

- **Nguyên nhân:** Gói khác vẫn kéo bản cũ (peer dependency tự cài từ lockfile)
- **Cách sửa:** Ghim phiên bản bằng `overrides` (hoặc cơ chế tương đương của trình quản lý gói); kiểm tra chỉ còn một bản
- **Phòng tránh:** [Ghi nhớ] Sau khi nâng gói lõi, kiểm tra số bản của nó trong thư mục cài đặt
