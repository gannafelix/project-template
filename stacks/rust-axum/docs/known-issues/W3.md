# W3: Build trong Docker chạy lại từ đầu mỗi lần, rất lâu

- **Nguyên nhân:** Không giữ thư mục registry/cache của cargo giữa các lần `docker run`
- **Cách sửa:** Gắn volume có tên cho `/usr/local/cargo/registry` (như lệnh ở W1); với `Dockerfile` thì build phụ thuộc ở lớp riêng trước khi chép `src/`
- **Phòng tránh:** [Tự động] `Dockerfile` mẫu đã tách lớp phụ thuộc
