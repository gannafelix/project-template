# A3: CLI sinh code tự thêm một dependency lạ (tên ngắn, không ai dùng) vào `package.json` hoặc file tương đương

- **Nguyên nhân:** CLI hiểu nhầm cấu hình hoặc alias của dự án
- **Cách sửa:** Gỡ dependency lạ, sửa lại import
- **Phòng tránh:** [Ghi nhớ] Sau mỗi lần chạy CLI sinh code: xem `git diff` của file khai báo dependency. **Không chấp nhận dependency lạ** chưa kiểm tra
