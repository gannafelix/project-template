# W1: Trên Windows, `cargo build`/`cargo test` lỗi ở bước link: `linking with link.exe failed`, kèm thông báo lạ như `link: extra operand`

- **Nguyên nhân:** Chưa cài Visual Studio Build Tools (MSVC). Rust tìm `link.exe` trên `PATH` và gặp `link.exe` của Git (`usr/bin/link.exe`, lệnh tạo hard link của Unix), không phải linker của MSVC
- **Cách sửa:** Cài Visual Studio Build Tools, workload "Desktop development with C++". Chưa cài được thì chạy qua Docker: `docker run --rm -v "$PWD:/app" -v cargo-registry:/usr/local/cargo/registry -w /app rust:1-slim cargo test`
- **Phòng tránh:** [Ghi nhớ] README ghi rõ yêu cầu MSVC và lệnh Docker thay thế. Gặp lỗi link trên Windows thì kiểm `where link` trước
