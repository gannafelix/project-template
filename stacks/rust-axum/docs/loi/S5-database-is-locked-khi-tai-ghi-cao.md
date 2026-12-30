# S5: `database is locked` khi tải ghi cao

- **Nguyên nhân:** Transaction ghi dài, hoặc transaction đọc trước rồi mới ghi trong khi kết nối khác đang ghi
- **Cách sửa:** Transaction ngắn; chuyển trạng thái bằng một lệnh `UPDATE ... WHERE` có điều kiện; kiểm `busy_timeout` đã đặt
- **Phòng tránh:** [Ghi nhớ] Xem `quy-chuan-database.md` mục 6
