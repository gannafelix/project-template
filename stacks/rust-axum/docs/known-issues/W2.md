# W2: Chạy lệnh Docker ở trên trong Git Bash thì `-v "$PWD:/app"` hoặc `-w /app` bị đổi thành đường dẫn Windows lạ

- **Nguyên nhân:** Git Bash (MSYS) tự chuyển giá trị trông giống đường dẫn Unix
- **Cách sửa:** Thêm `MSYS_NO_PATHCONV=1` trước lệnh, hoặc chạy trong PowerShell với `${PWD}`
- **Phòng tránh:** [Ghi nhớ] Xem lõi `docs/09` W6
