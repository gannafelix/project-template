# R10: Gọi `/cdn-cgi/handler/scheduled` ở dev server ra 404, cron không chạy

- **Nguyên nhân:** Dev server của vinext tự xử lý request, không đi qua entry riêng `worker/index.ts` (nơi có handler `scheduled`)
- **Cách sửa:** Thử cron trên bản build: `pnpm --filter <app> build && pnpm --filter <app> start`, rồi gọi endpoint scheduled cục bộ của wrangler/vite
- **Phòng tránh:** [Ghi nhớ] Logic cron đặt ở `packages/db` có test tích hợp; chỉ phần nối vào Worker mới thử bằng bản build
