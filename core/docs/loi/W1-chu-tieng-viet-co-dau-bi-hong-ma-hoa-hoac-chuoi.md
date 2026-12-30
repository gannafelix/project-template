# W1: Chữ tiếng Việt có dấu bị hỏng mã hóa, hoặc chuỗi/regex có `\` bị sai sau khi ghi file bằng lệnh shell (`\\u0300` thành ký tự thật, `[\\/]` thành `[\/]`)

- **Nguyên nhân:** Shell trên Windows (Git Bash, PowerShell) xử lý mã hóa ký tự và dấu `\` trong heredoc, `echo`, `node -e`, `sed` không như mong đợi
- **Cách sửa:** Sửa lại bằng công cụ Edit hoặc Write, không qua shell
- **Phòng tránh:** [Ghi nhớ] **Không dùng shell để ghi file có chữ có dấu hoặc có dấu `\`**. Dùng Edit/Write. Regex Unicode viết dạng thoát (`\\u0300-\\u036f`) trong chuỗi
