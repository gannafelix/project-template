# B4: (Phòng ngừa) bật/tắt bằng cách đọc rồi ghi giá trị ngược lại

- **Nguyên nhân:** Hai request cùng lúc ghi đè nhau
- **Cách sửa:** `SET is_active = NOT is_active` trong một câu
- **Phòng tránh:** [Ghi nhớ]
