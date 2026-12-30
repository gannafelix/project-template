# R16: Form gửi lần hai thất bại vì widget không cấp token mới

- **Nguyên nhân:** Hàm đọc `ref.current` TRƯỚC khi `await`; lúc đó widget chưa gắn nên biến là null, sau `await` không `reset` được
- **Cách sửa:** Đọc lại `ref.current` sau `await` rồi mới dùng
- **Phòng tránh:** [Ghi nhớ] Giá trị từ ref dùng sau `await` thì đọc lại sau `await`. Test e2e gửi form hai lần
