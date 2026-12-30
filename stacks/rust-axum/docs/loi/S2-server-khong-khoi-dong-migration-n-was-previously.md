# S2: Server không khởi động: `migration <n> was previously applied but has been modified`

- **Nguyên nhân:** Sửa file migration đã chạy; SQLx so checksum
- **Cách sửa:** Hoàn lại nội dung cũ của file, tạo migration mới cho thay đổi
- **Phòng tránh:** [Ghi nhớ] Không sửa migration đã merge
