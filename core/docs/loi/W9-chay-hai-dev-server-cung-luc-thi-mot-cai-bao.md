# W9: Chạy hai dev server cùng lúc thì một cái báo `EADDRINUSE`; tắt rồi bật lại cũng báo vậy

- **Nguyên nhân:** Hai app cùng dùng một cổng mặc định (ví dụ cổng debugger). Trên Windows, dừng lệnh cha không dừng tiến trình con, nên cổng cũ vẫn bị giữ
- **Cách sửa:** Mỗi app một cổng riêng trong cấu hình. Còn tiến trình cũ thì dừng theo cổng (PowerShell: `Get-NetTCPConnection -LocalPort <cổng>` → `Stop-Process`)
- **Phòng tránh:** [Tự động] Cổng riêng trong cấu hình. [Ghi nhớ] Khởi động lại dev server thì dừng theo cổng, không chỉ dừng lệnh cha
