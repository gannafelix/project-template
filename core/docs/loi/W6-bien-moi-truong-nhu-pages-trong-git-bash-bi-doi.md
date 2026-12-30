# W6: Biến môi trường như `PAGES=/` trong Git Bash bị đổi thành `C:/Program Files/Git/`

- **Nguyên nhân:** Git Bash (MSYS) tự chuyển giá trị trông giống đường dẫn sang đường dẫn Windows
- **Cách sửa:** Thêm `MSYS_NO_PATHCONV=1` trước lệnh
- **Phòng tránh:** [Ghi nhớ] Truyền URL hoặc đường dẫn kiểu Unix qua biến môi trường trên Windows thì luôn thêm `MSYS_NO_PATHCONV=1`
