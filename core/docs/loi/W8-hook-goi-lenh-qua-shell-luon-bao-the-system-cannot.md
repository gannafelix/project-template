# W8: Hook gọi lệnh qua shell luôn báo _"The system cannot find the path specified"_, kể cả file sạch

- **Nguyên nhân:** `spawnSync(..., { shell: true })` chạy `cmd.exe /d /s /c "<lệnh>"`. Cờ `/s` bỏ dấu nháy đầu và cuối của cả dòng lệnh, nên tên lệnh bị bọc nháy thành sai
- **Cách sửa:** Không bọc nháy tên lệnh, chỉ bọc nháy các tham số
- **Phòng tránh:** [Ghi nhớ] Gọi lệnh qua shell trên Windows: tên lệnh để trần, chỉ bọc nháy tham số. Sửa hook thì thử bằng một file có lỗi thật xem hook có chặn không
