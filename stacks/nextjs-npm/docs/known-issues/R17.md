# R17: Form gửi lần hai thất bại vì widget (chống bot, bản đồ) không reset

- **Nguyên nhân:** Hàm đọc `ref.current` TRƯỚC khi `await`; lúc đó widget chưa gắn nên biến là null
- **Cách sửa:** Đọc lại `ref.current` sau `await` rồi mới dùng
- **Phòng tránh:** [Ghi nhớ] Test e2e gửi form hai lần
