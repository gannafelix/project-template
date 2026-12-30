# B5: (Phòng ngừa) hai người cùng duyệt một bản ghi

- **Nguyên nhân:** Đọc trạng thái rồi mới ghi
- **Cách sửa:** `UPDATE ... WHERE status = <trạng thái đã đọc>`, kiểm số dòng
- **Phòng tránh:** [Ghi nhớ] Có test tích hợp race
