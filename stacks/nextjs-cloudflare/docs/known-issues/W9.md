# W9: Chạy hai app dev cùng lúc thì một app báo `EADDRINUSE 127.0.0.1:9229`; tắt rồi bật lại vẫn báo

- **Nguyên nhân:** Hai app cùng dùng cổng debugger mặc định 9229 của workerd. Trên Windows, dừng `pnpm` không dừng tiến trình vite con
- **Cách sửa:** Mỗi app một `inspectorPort` trong `vite.config.ts`. Còn tiến trình cũ thì dừng theo cổng (PowerShell: `Get-NetTCPConnection -LocalPort <cổng>` → `Stop-Process`)
- **Phòng tránh:** [Tự động] Cổng riêng trong `vite.config.ts`. [Ghi nhớ] Khởi động lại dev server thì dừng theo cổng
