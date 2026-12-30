# W8: Hook gọi lệnh qua shell trên Windows luôn báo _"The system cannot find the path specified"_, kể cả file sạch

- **Nguyên nhân:** `spawnSync(..., { shell: true })` chạy `cmd.exe /d /s /c "<lệnh>"`. Cờ `/s` bỏ dấu nháy đầu và cuối cả dòng, nên `"pnpm" "exec" …` thành `pnpm" "exec …`
- **Cách sửa:** Không bọc nháy tên lệnh (`pnpm`), chỉ bọc nháy tham số
- **Phòng tránh:** [Ghi nhớ] Sửa hook thì thử bằng một file có lỗi thật (ví dụ `any`) xem hook có chặn không
